import type { NextRequest } from "next/server";
import { del, get, list, put } from "@vercel/blob";
import { AI_MAX_OUTPUT_TOKENS, AI_MODEL, getApiKey } from "@/lib/ai/config";
import {
  SESSION_COOKIE,
  clearedCookie,
  deviceLabel,
  newDeviceId,
  readSession,
  sessionCookie,
  signSession,
} from "@/lib/khulwa/session";

/**
 * الخلوة's own server route: one file, four actions.
 *
 * `put` takes one uploaded file and writes it to a private store, `list` reads
 * the room's own prefix back, `file` streams one blob to the person who asked
 * for it, and `delete` removes them.
 *
 * The store is private: nothing here is reachable by URL without this route, and
 * every call has to name the room it belongs to. A room code is 24 random hex
 * characters, made in the browser on the first visit — the same shelf opens on
 * another device only when the same code is typed there.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ROOM_PATTERN = /^[a-z0-9]{16,40}$/;
const KINDS = new Set(["summary", "exam", "other"]);
/** Just under the platform's 4.5 MB request-body ceiling for a function. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_DELETE_BATCH = 50;
const LIST_PAGE = 1000;
/** One Gemini call reads the file for its own structure, or for one chapter of it. */
const MAX_AI_BYTES = 6 * 1024 * 1024;
const LOG_KIND = "log";
const MAX_LIST_PAGES = 10;

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

interface Item {
  pathname: string;
  name: string;
  kind: string;
  size: number;
  uploadedAt: string;
}

function fail(status: number, code: string): Response {
  return Response.json({ error: code }, { status });
}

/** The section is same-origin only: a browser POST always carries one of these. */
function sameOrigin(request: NextRequest): boolean {
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source) return false;
  try {
    const from = new URL(source);
    const host = request.headers.get("host");
    if (host && from.host.toLowerCase() === host.toLowerCase()) return true;
    return ["localhost", "127.0.0.1", "[::1]"].includes(from.hostname);
  } catch {
    return false;
  }
}

/**
 * The room code never rides in a URL. The page sends it as a header on every
 * call, so a stored link, a history entry or a screenshot of the address bar
 * carries nothing that opens the room.
 */
const ROOM_HEADER = "x-khulwa-room";
const PATH_HEADER = "x-khulwa-path";

/** A fresh code with the same shape the browser makes: 24 lower-case hex. */
function freshRoom(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function roomFrom(request: NextRequest): string | null {
  return readRoom(request.headers.get(ROOM_HEADER));
}

/** Nothing that reaches a log line may carry the room code or a token. */
function safeError(error: unknown, room?: string | null): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const stripped = room ? text.split(room).join("[room]") : text;
  return stripped.replace(/[A-Za-z0-9_-]{20,}/g, "[redacted]").slice(0, 300);
}

/* -------------------------------------------------------------------------- */
/* Devices: one session each, and a registry that can end any of them          */
/* -------------------------------------------------------------------------- */

const REGISTRY_PREFIX = "sessions";
const MAX_DEVICES = 40;
const SEEN_WRITE_MS = 10 * 60 * 1000;

interface Device {
  id: string;
  label: string;
  createdAt: number;
  lastSeenAt: number;
  revokedAt?: number;
}

interface Registry {
  devices: Device[];
}

async function readRegistry(room: string): Promise<Registry> {
  try {
    const stored = await get(`${REGISTRY_PREFIX}/${room}.json`, { access: "private" });
    if (!stored || stored.statusCode !== 200) return { devices: [] };
    const parsed = (await new Response(stored.stream).json()) as Registry;
    return Array.isArray(parsed.devices) ? parsed : { devices: [] };
  } catch {
    return { devices: [] };
  }
}

async function writeRegistry(room: string, registry: Registry): Promise<void> {
  await put(`${REGISTRY_PREFIX}/${room}.json`, JSON.stringify(registry), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/**
 * The only gate. The room comes from the signed cookie, never from the request,
 * and the registry is read fresh every time so a revocation is felt on the very
 * next request instead of waiting out a cache.
 */
async function authorize(
  request: NextRequest,
): Promise<{ room: string; deviceId: string; error?: never } | { error: Response; room?: never; deviceId?: never }> {
  const payload = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!payload) return { error: fail(401, "no_session") };
  const registry = await readRegistry(payload.r);
  const device = registry.devices.find((item) => item.id === payload.d);
  if (!device || device.revokedAt) return { error: fail(401, "revoked") };
  if (Date.now() - device.lastSeenAt > SEEN_WRITE_MS) {
    device.lastSeenAt = Date.now();
    await writeRegistry(payload.r, registry).catch(() => undefined);
  }
  return { room: payload.r, deviceId: payload.d };
}

function readRoom(value: string | null): string | null {
  if (!value) return null;
  const clean = value.trim().toLowerCase();
  return ROOM_PATTERN.test(clean) ? clean : null;
}

/** `khulwa/<room>/<kind>/<time>-<name>` → the parts the list draws. */
function parsePathname(pathname: string): Item | null {
  const parts = pathname.split("/");
  if (parts.length !== 4 || parts[0] !== "khulwa") return null;
  const [, , kind, file] = parts;
  if (!KINDS.has(kind)) return null;
  const name = file.replace(/^\d+-/, "");
  if (!name) return null;
  return { pathname, name, kind, size: 0, uploadedAt: "" };
}

/** One Gemini call, JSON in and JSON out, the same provider the rest of the site uses. */
async function askGemini(parts: unknown[], maxTokens = 2048): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("not_configured");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(AI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const upstream = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0.2, maxOutputTokens: Math.min(maxTokens, AI_MAX_OUTPUT_TOKENS) },
    }),
    signal: AbortSignal.timeout(55_000),
  });
  if (!upstream.ok) throw new Error(`upstream_${upstream.status}`);
  const reply = (await upstream.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return (reply.candidates?.[0]?.content?.parts ?? []).map((part) => part?.text ?? "").join("").trim();
}

/** Pulls the first JSON object out of a reply that may be wrapped in prose or fences. */
function readJsonObject<T>(raw: string): T | null {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

/** Reads a private blob back as base64, the shape Gemini takes for a PDF. */
async function readBlobAsBase64(pathname: string): Promise<{ data: string; mimeType: string } | null> {
  const blob = await get(pathname, { access: "private" });
  if (!blob || blob.statusCode !== 200) return null;
  if (blob.blob.size > MAX_AI_BYTES) return null;
  const buffer = Buffer.from(await new Response(blob.stream).arrayBuffer());
  return { data: buffer.toString("base64"), mimeType: blob.blob.contentType || "application/pdf" };
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action");
  // A URL that still carries ?room= is an old link: it grants nothing now.
  const gate = await authorize(request);
  if (gate.error) return gate.error;
  const room = gate.room;

  if (action === "list") {
    try {
      const found: Item[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const result = await list({ prefix: `khulwa/${room}/`, cursor, limit: LIST_PAGE });
        for (const blob of result.blobs) {
          const parsed = parsePathname(blob.pathname);
          if (!parsed) continue;
          found.push({ ...parsed, size: blob.size, uploadedAt: blob.uploadedAt.toISOString() });
        }
        if (!result.hasMore || !result.cursor) break;
        cursor = result.cursor;
      }
      found.sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
      return Response.json({ files: found });
    } catch (error) {
      console.error("[khulwa] list failed", safeError(error, room));
      return fail(502, "list_failed");
    }
  }

  if (action === "log") {
    try {
      const entries: unknown[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const result = await list({ prefix: `khulwa/${room}/${LOG_KIND}/`, cursor, limit: LIST_PAGE });
        for (const blob of result.blobs) {
          const stored = await get(blob.pathname, { access: "private" });
          if (!stored || stored.statusCode !== 200) continue;
          try {
            entries.push(JSON.parse(await new Response(stored.stream).text()));
          } catch {
            /* a half-written record is skipped, not shown as a broken row */
          }
        }
        if (!result.hasMore || !result.cursor) break;
        cursor = result.cursor;
      }
      entries.sort((a, b) => ((b as { at?: number }).at ?? 0) - ((a as { at?: number }).at ?? 0));
      return Response.json({ room, sessions: entries });
    } catch (error) {
      console.error("[khulwa] log read failed", safeError(error, room));
      return fail(502, "log_failed");
    }
  }

  if (action === "file") {
    // The page sends only the tail: the room prefix is added here, from the
    // session, so the code is not carried by the client at all.
    const tail = request.headers.get(PATH_HEADER) ?? "";
    if (!tail || tail.startsWith("/") || tail.includes("..")) return fail(400, "bad_path");
    const pathname = `khulwa/${room}/${tail}`;
    try {
      const blob = await get(pathname, { access: "private" });
      if (!blob || blob.statusCode !== 200) return fail(404, "not_found");
      const name = pathname.split("/").pop()?.replace(/^\d+-/, "") ?? "file";
      const disposition = params.get("download") === "1" ? "attachment" : "inline";
      return new Response(blob.stream, {
        headers: {
          "Content-Type": blob.blob.contentType || "application/octet-stream",
          "Content-Length": String(blob.blob.size),
          "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(name)}`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      console.error("[khulwa] read failed", safeError(error, room));
      return fail(502, "read_failed");
    }
  }

  return fail(400, "bad_action");
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return fail(403, "forbidden");
  const action = request.nextUrl.searchParams.get("action");

  if (action === "pair") {
    // The code is used once, here, and never again on this device.
    const room = roomFrom(request);
    if (!room) return fail(400, "bad_room");
    const existing = readSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (existing && existing.r === room) {
      const known = await readRegistry(room);
      const device = known.devices.find((item) => item.id === existing.d);
      if (device && !device.revokedAt) {
        return Response.json({ paired: true, deviceId: existing.d, room });
      }
    }
    const registry = await readRegistry(room);
    const device: Device = {
      id: newDeviceId(),
      label: deviceLabel(request.headers.get("user-agent")),
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    const kept = registry.devices.filter((item) => !item.revokedAt).slice(-(MAX_DEVICES - 1));
    const revoked = registry.devices.filter((item) => item.revokedAt).slice(-MAX_DEVICES);
    await writeRegistry(room, { devices: [...revoked, ...kept, device] });
    const token = signSession({ r: room, d: device.id, i: device.createdAt });
    return Response.json(
      { paired: true, deviceId: device.id, room },
      { headers: { "Set-Cookie": sessionCookie(token) } },
    );
  }

  const gate = await authorize(request);
  if (gate.error) return gate.error;
  const headerRoom = gate.room;

  if (action === "put") {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail(400, "bad_request");
    }
    const room = headerRoom;
    const kindRaw = typeof form.get("kind") === "string" ? (form.get("kind") as string) : "";
    const kind = KINDS.has(kindRaw) ? kindRaw : "";
    const file = form.get("file");
    if (!room || !kind) return fail(400, "bad_request");
    if (!(file instanceof File)) return fail(400, "bad_file");
    if (file.size === 0) return fail(400, "empty_file");
    if (file.size > MAX_UPLOAD_BYTES) return fail(413, "too_large");
    if (file.type && !ALLOWED_TYPES.includes(file.type)) return fail(415, "unsupported_type");

    const name = String(form.get("name") || file.name || "file");
    const pathname = `khulwa/${room}/${kind}/${Date.now()}-${name}`;
    try {
      const stored = await put(pathname, file, {
        access: "private",
        contentType: file.type || "application/octet-stream",
        addRandomSuffix: false,
      });
      return Response.json({
        pathname: stored.pathname,
        name,
        kind,
        size: file.size,
        uploadedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("[khulwa] put failed", safeError(error, room));
      return fail(502, "put_failed");
    }
  }

  if (action === "outline") {
    let payload: { room?: unknown; path?: unknown; lang?: unknown };
    try {
      payload = (await request.json()) as { room?: unknown; path?: unknown; lang?: unknown };
    } catch {
      return fail(400, "bad_request");
    }
    const room = headerRoom;
    const tail = typeof payload.path === "string" ? payload.path : "";
    if (!tail || tail.startsWith("/") || tail.includes("..")) return fail(400, "bad_request");
    const pathname = `khulwa/${room}/${tail}`;
    const interfaceLanguage = payload.lang === "en" ? "en" : "ar";
    try {
      const file = await readBlobAsBase64(pathname);
      if (!file) return fail(413, "too_large");
      const prompt = [
        "اقرأ هذا الملف وأعد هيكله كما هو مكتوب فيه، لا كما تتوقعه.",
        "أعد قائمة الفصول أو الأقسام أو التجارب الموجودة فيه فعلاً، بالترتيب.",
        "لكل عنصر: اسمه كما في الملف بالحرف (label)، ورقم أول صفحة (from) وآخر صفحة (to) إن استطعت تحديدهما، وإلا null.",
        "أضف أيضاً labelLocal: اسم العنصر نفسه بلغة الواجهة المطلوبة أدناه، ترجمة قصيرة أمينة لا تشرح ولا تضيف. إن كان اسم العنصر باللغة المطلوبة أصلاً، أعد نفس النص.",
        "لا تخترع فصلاً غير موجود، ولا تدمج فصلين. إن لم يكن في الملف تقسيم واضح، أعد عنصراً واحداً اسمه «الملف كامل» بصفحات من 1 إلى عدد الصفحات.",
        interfaceLanguage === "ar" ? "لغة الواجهة المطلوبة: العربية." : "لغة الواجهة المطلوبة: الإنجليزية.",
        'أعد JSON فقط: {"chapters":[{"label":"...","labelLocal":"...","from":1,"to":12}]}',
      ].join("\n");
      const raw = await askGemini([{ inlineData: { mimeType: file.mimeType, data: file.data } }, { text: prompt }], 2048);
      const parsed = readJsonObject<{
        chapters?: { label?: string; labelLocal?: string; from?: number | null; to?: number | null }[];
      }>(raw);
      const chapters = (parsed?.chapters ?? [])
        .filter((chapter) => typeof chapter?.label === "string" && chapter.label.trim().length > 0)
        .slice(0, 24)
        .map((chapter) => ({
          label: String(chapter.label).trim().slice(0, 80),
          labelLocal:
            typeof chapter.labelLocal === "string" && chapter.labelLocal.trim().length > 0
              ? chapter.labelLocal.trim().slice(0, 80)
              : String(chapter.label).trim().slice(0, 80),
          from: typeof chapter.from === "number" ? chapter.from : null,
          to: typeof chapter.to === "number" ? chapter.to : null,
        }));
      if (chapters.length === 0) return fail(502, "no_outline");
      return Response.json({ chapters });
    } catch (error) {
      console.error("[khulwa] outline failed", safeError(error, room));
      return fail(502, "outline_failed");
    }
  }

  if (action === "exam") {
    let payload: {
      room?: unknown;
      path?: unknown;
      label?: unknown;
      from?: unknown;
      to?: unknown;
      count?: unknown;
      lang?: unknown;
    };
    try {
      payload = (await request.json()) as typeof payload;
    } catch {
      return fail(400, "bad_request");
    }
    const room = headerRoom;
    const tail = typeof payload.path === "string" ? payload.path : "";
    const label = typeof payload.label === "string" ? payload.label.slice(0, 120) : "";
    if (!tail || tail.startsWith("/") || tail.includes("..") || !label) {
      return fail(400, "bad_request");
    }
    const pathname = `khulwa/${room}/${tail}`;
    const from = typeof payload.from === "number" && payload.from > 0 ? Math.floor(payload.from) : null;
    const to = typeof payload.to === "number" && payload.to > 0 ? Math.floor(payload.to) : from;
    const count = typeof payload.count === "number" ? Math.min(10, Math.max(4, Math.floor(payload.count))) : 6;
    const examLanguage = payload.lang === "en" ? "en" : "ar";
    try {
      const file = await readBlobAsBase64(pathname);
      if (!file) return fail(413, "too_large");
      // One call, not two: the model reads the chapter straight from the file and
      // writes the questions in the same pass. Two sequential calls (extract,
      // then write) could outlast the function's own time budget on a slow day.
      const range = from && to && to >= from ? `من الصفحة ${from} إلى الصفحة ${to}` : "الفصل المذكور";
      const examPrompt = [
        "أنت مصمّم امتحانات جامعية. اقرأ من هذا الملف " + range + " فقط، ولا تستخدم أي معلومة من خارجها.",
        `الفصل المطلوب: «${label}». إن لم تطابق الصفحات الفصل، فاعتمد الفصل المذكور بالاسم.`,
        "تجاهل كل ما هو إداري: أسماء المحاضرين والطلاب، رموز المساق، التواريخ وأرقام الصفحات، توزيع الدرجات، الترويسات.",
        "كل سؤال يجب أن يقيس شيئاً يُسأل عنه الطالب فعلاً، وأن تكون الخيارات الخاطئة نتائج أخطاء شائعة.",
        `اكتب ${count} أسئلة اختيار من متعدد من جوهر المادة، لكل سؤال أربعة خيارات وواحد صحيح.`,
        "أضف لكل سؤال حقل why: انقل الجملة التي يبني عليها السؤال من المادة بين «...» ثم اشرح في سطر واحد.",
        examLanguage === "ar"
          ? "اكتب الأسئلة والخيارات والشرح بالعربية الفصحى مهما كانت لغة المادة: الطالب يقرأ الواجهة بالعربية. أما الرموز والمعادلات فاتركها كما هي بصيغة LaTeX بين علامتي دولار، وإن كان المصطلح الإنجليزي هو الأصل في المادة فاذكره بين قوسين بعد العربي."
          : "Write the questions, the options and the explanations in English whatever language the material is in: the reader is using the English interface. Keep formulas in LaTeX between dollar signs.",
        'أعد JSON فقط: {"title":"...","questions":[{"q":"...","options":["..","..","..",".."],"correct":0,"why":"..."}]}',
      ].join("\n");
      const raw = await askGemini(
        [{ inlineData: { mimeType: file.mimeType, data: file.data } }, { text: examPrompt }],
        4096,
      );
      const parsed = readJsonObject<{
        title?: string;
        questions?: { q?: string; options?: string[]; correct?: number; why?: string }[];
      }>(raw);
      const questions = (parsed?.questions ?? [])
        .filter(
          (question) =>
            typeof question?.q === "string" &&
            Array.isArray(question.options) &&
            question.options.length === 4 &&
            typeof question.correct === "number" &&
            question.correct >= 0 &&
            question.correct < 4,
        )
        .slice(0, count);
      if (questions.length < 3) return fail(502, "bad_exam");
      return Response.json({
        title: typeof parsed?.title === "string" ? parsed.title : label,
        scope: label,
        questions,
      });
    } catch (error) {
      console.error("[khulwa] exam failed", safeError(error, room));
      return fail(502, "exam_failed");
    }
  }

  if (action === "log") {
    let payload: Record<string, unknown>;
    try {
      payload = (await request.json()) as Record<string, unknown>;
    } catch {
      return fail(400, "bad_request");
    }
    const room = headerRoom;
    if (!room) return fail(401, "no_room");
    const at = Date.now();
    const minutes = Math.min(600, Math.max(0, Math.round(Number(payload.minutes) || 0)));
    const record = {
      at,
      minutes,
      material: String(payload.material ?? "").slice(0, 120),
      materialPath: String(payload.materialPath ?? "").slice(0, 300),
      scope: String(payload.scope ?? "").slice(0, 120),
      score: Math.min(100, Math.max(0, Math.round(Number(payload.score) || 0))),
      correct: Math.min(50, Math.max(0, Math.round(Number(payload.correct) || 0))),
      total: Math.min(50, Math.max(0, Math.round(Number(payload.total) || 0))),
      points: Math.min(200, Math.max(0, Math.round(Number(payload.points) || 0))),
    };
    try {
      await put(`khulwa/${room}/${LOG_KIND}/${at}-${Math.random().toString(36).slice(2, 8)}.json`, JSON.stringify(record), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
      });
      return Response.json({ saved: true, record });
    } catch (error) {
      console.error("[khulwa] log write failed", safeError(error, room));
      return fail(502, "log_failed");
    }
  }

  if (action === "delete") {
    let payload: { room?: unknown; pathnames?: unknown };
    try {
      payload = (await request.json()) as { room?: unknown; pathnames?: unknown };
    } catch {
      return fail(400, "bad_request");
    }
    const room = headerRoom;
    if (!room) return fail(401, "no_room");
    const tails = Array.isArray(payload.pathnames)
      ? payload.pathnames.filter((value): value is string => typeof value === "string")
      : [];
    if (tails.length === 0 || tails.length > MAX_DELETE_BATCH) return fail(400, "bad_request");
    if (tails.some((tail) => !tail || tail.startsWith("/") || tail.includes(".."))) {
      return fail(400, "bad_path");
    }
    const pathnames = tails.map((tail) => `khulwa/${room}/${tail}`);
    try {
      await del(pathnames);
      return Response.json({ deleted: pathnames.length });
    } catch (error) {
      console.error("[khulwa] delete failed", safeError(error, room));
      return fail(502, "delete_failed");
    }
  }


  if (action === "devices") {
    const registry = await readRegistry(headerRoom);
    const devices = registry.devices
      .filter((item) => !item.revokedAt)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .map((item) => ({
        id: item.id,
        label: item.label,
        createdAt: item.createdAt,
        lastSeenAt: item.lastSeenAt,
        current: item.id === gate.deviceId,
      }));
    return Response.json({ devices });
  }

  if (action === "revoke") {
    let payload: { deviceId?: unknown };
    try {
      payload = (await request.json()) as { deviceId?: unknown };
    } catch {
      return fail(400, "bad_request");
    }
    const target = typeof payload.deviceId === "string" ? payload.deviceId : "";
    const registry = await readRegistry(headerRoom);
    const device = registry.devices.find((item) => item.id === target);
    if (!device) return fail(404, "no_device");
    device.revokedAt = Date.now();
    await writeRegistry(headerRoom, registry);
    // Revoking the device that asked also ends its own cookie.
    const headers: Record<string, string> = {};
    if (target === gate.deviceId) headers["Set-Cookie"] = clearedCookie();
    return Response.json({ revoked: target }, { headers });
  }

  if (action === "revoke-all") {
    const registry = await readRegistry(headerRoom);
    const at = Date.now();
    // The device that asks stays connected: cutting it off here would only
    // re-pair it with the code it already holds, which is theatre.
    registry.devices.forEach((item) => {
      if (!item.revokedAt && item.id !== gate.deviceId) item.revokedAt = at;
    });
    await writeRegistry(headerRoom, registry);
    return Response.json({ revoked: true });
  }

  if (action === "rotate") {
    // A code that has been pasted somewhere can be retired: everything the room
    // owns is copied to a new code, then the old code is emptied, so the old
    // string opens nothing at all.
    const room = headerRoom;
    if (!room) return fail(401, "no_room");
    let proof: { code?: unknown };
    try {
      proof = (await request.json()) as { code?: unknown };
    } catch {
      return fail(400, "bad_request");
    }
    if (typeof proof.code !== "string" || readRoom(proof.code) !== room) return fail(403, "no_code");
    const next = freshRoom();
    try {
      const moved: string[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const result = await list({ prefix: `khulwa/${room}/`, cursor, limit: LIST_PAGE });
        for (const blob of result.blobs) {
          const stored = await get(blob.pathname, { access: "private" });
          if (!stored || stored.statusCode !== 200) continue;
          const tail = blob.pathname.slice(`khulwa/${room}/`.length);
          await put(`khulwa/${next}/${tail}`, stored.stream, {
            access: "private",
            contentType: stored.blob.contentType || "application/octet-stream",
            addRandomSuffix: false,
          });
          moved.push(blob.pathname);
        }
        if (!result.hasMore || !result.cursor) break;
        cursor = result.cursor;
      }
      if (moved.length > 0) await del(moved);
      // Every device paired with the retired code is gone with it.
      await del([`${REGISTRY_PREFIX}/${room}.json`]).catch(() => undefined);
      return Response.json({ room: next, moved: moved.length });
    } catch (error) {
      console.error("[khulwa] rotate failed", safeError(error, room));
      return fail(502, "rotate_failed");
    }
  }

  return fail(400, "bad_action");
}
