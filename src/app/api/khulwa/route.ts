import type { NextRequest } from "next/server";
import { del, get, list, put } from "@vercel/blob";
import { AI_MAX_OUTPUT_TOKENS, AI_MODEL, getApiKey } from "@/lib/ai/config";
import { fileId, normalisePath, overRoomCreateCap, resolveRoom, rotateRoomKey } from "@/lib/khulwa/rooms";
import { clientIp } from "@/lib/ai/guards";
import { cleanFileName } from "@/lib/khulwa/khulwa";

/**
 * خلوة's own server route: one file, four actions.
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
/**
 * A room is a person's summaries and exams, not a drive. Sixty megabytes is
 * about fifteen full-size files or sixty small ones — far more than a semester
 * of notes needs, and small enough that a loop cannot run up a bill.
 */
const MAX_ROOM_BYTES = 60 * 1024 * 1024;
/** A rolling hour, one counter per action per room. */
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMITS: Record<string, number> = { put: 20, outline: 10, exam: 10, log: 60 };
const LIMIT_PREFIX = "limits";
const MAX_DELETE_BATCH = 50;
const LIST_PAGE = 1000;
/** One Gemini call reads the file for its own structure, or for one chapter of it. */
const MAX_AI_BYTES = 6 * 1024 * 1024;
const LOG_KIND = "log";
/** Room answers are for this person's screen only, never a shared cache. */
const PRIVATE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } as const;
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
  /** what the client sees: kind and file, never the room */
  id: string;
  name: string;
  kind: string;
  size: number;
  uploadedAt: string;
}

function fail(status: number, code: string): Response {
  return Response.json({ error: code }, { status });
}

/**
 * This address has opened its share of new rooms this hour. It is answered in
 * the section's own words, and a person who already has a room never sees it:
 * the cap only ever lands on a key that does not open a room yet.
 */
function roomLimit(): Response {
  return Response.json(
    {
      error: "room_limit",
      message:
        "وصلت الحدّ الأقصى لإنشاء غرف جديدة من هذا الاتصال (٢٠ غرفة بالساعة). جرّب بعد ساعة، أو افتح غرفتك المحفوظة من رمزها.",
    },
    { status: 429, headers: { ...PRIVATE, "Retry-After": "3600" } },
  );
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

function roomFrom(request: NextRequest): string | null {
  return readRoom(request.headers.get(ROOM_HEADER));
}

/** Nothing that reaches a log line may carry a key, a token or a raw SDK string. */
function safeError(error: unknown, key?: string | null): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const stripped = key ? text.split(key).join("[key]") : text;
  return stripped.replace(/[A-Za-z0-9_-]{20,}/g, "[redacted]").slice(0, 300);
}

/* -------------------------------------------------------------------------- */
/* Limits: a ceiling on what a room stores, and a rate on what it can spend     */
/* -------------------------------------------------------------------------- */

async function roomBytes(room: string): Promise<number> {
  let total = 0;
  let cursor: string | undefined;
  for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
    const result = await list({ prefix: `khulwa/${room}/`, cursor, limit: LIST_PAGE });
    for (const blob of result.blobs) total += blob.size;
    if (!result.hasMore || !result.cursor) break;
    cursor = result.cursor;
  }
  return total;
}

/**
 * Counts the expensive calls per room per hour. A failed counter never blocks
 * the work: the limit exists to stop a loop, not to punish a slow day.
 */
async function overRate(room: string, action: string): Promise<boolean> {
  const cap = RATE_LIMITS[action];
  if (!cap) return false;
  const bucket = Math.floor(Date.now() / RATE_WINDOW_MS);
  const prefix = `${LIMIT_PREFIX}/${room}/${action}-${bucket}-`;
  let count = 0;
  try {
    const result = await list({ prefix, limit: cap + 1 });
    count = result.blobs.length;
  } catch {
    count = 0;
  }
  if (count === 0) {
    // First call in this hour: clear the markers of the hours before it.
    try {
      const older = await list({ prefix: `${LIMIT_PREFIX}/${room}/${action}-`, limit: 200 });
      const stale = older.blobs.filter((blob) => !blob.pathname.startsWith(prefix)).map((blob) => blob.pathname);
      if (stale.length > 0) await del(stale);
    } catch {
      /* housekeeping is best effort */
    }
  }
  if (count >= cap) return true;
  try {
    await put(`${prefix}${Math.random().toString(36).slice(2, 8)}.json`, "1", {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
    });
  } catch {
    /* counting is best effort */
  }
  return false;
}

function readRoom(value: string | null): string | null {
  if (!value) return null;
  const clean = value.trim().toLowerCase();
  return ROOM_PATTERN.test(clean) ? clean : null;
}

/** `khulwa/<room>/<kind>/<time>-<name>` → the parts the list draws. */
function parsePathname(pathname: string): (Omit<Item, "id"> & { pathname: string }) | null {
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
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(AI_MODEL)}:generateContent`;
  const upstream = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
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

/** HEAD is not part of this route's contract, and it never reaches a write. */
export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action");
  // A URL that still carries ?room= is an old link: it grants nothing now.
  const key = roomFrom(request);
  if (!key) return fail(401, "no_room");
  const found = await resolveRoom(key, false);
  if (!found) return Response.json({ files: [], sessions: [] }, { headers: PRIVATE });
  const room = found.id;

  if (action === "list") {
    try {
      const found: Item[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
        const result = await list({ prefix: `khulwa/${room}/`, cursor, limit: LIST_PAGE });
        for (const blob of result.blobs) {
          const parsed = parsePathname(blob.pathname);
          if (!parsed) continue;
          const { pathname, ...rest } = parsed;
          found.push({ ...rest, id: fileId(pathname, room), size: blob.size, uploadedAt: blob.uploadedAt.toISOString() });
        }
        if (!result.hasMore || !result.cursor) break;
        cursor = result.cursor;
      }
      found.sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
      return Response.json({ files: found }, { headers: PRIVATE });
    } catch (error) {
      console.error("[khulwa] list failed", String(error));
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
      return Response.json({ sessions: entries }, { headers: PRIVATE });
    } catch (error) {
      console.error("[khulwa] log read failed", String(error));
      return fail(502, "log_failed");
    }
  }

  if (action === "file") {
    const given = request.headers.get(PATH_HEADER) ?? "";
    const pathname = normalisePath(room, given, key);
    if (!pathname) return fail(400, "bad_path");
    try {
      const blob = await get(pathname, { access: "private" });
      if (!blob || blob.statusCode !== 200) return fail(404, "not_found");
      const name = pathname.split("/").pop()?.replace(/^\d+-/, "") ?? "file";
      const stored = blob.blob.contentType || "application/octet-stream";
      // only a type this route already accepts may render in the page; anything
      // else leaves as a file the browser has to download
      const renderable = ALLOWED_TYPES.includes(stored);
      const disposition = renderable && params.get("download") !== "1" ? "inline" : "attachment";
      return new Response(blob.stream, {
        headers: {
          "Content-Type": renderable ? stored : "application/octet-stream",
          "Content-Length": String(blob.blob.size),
          "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(name)}`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      console.error("[khulwa] read failed", String(error));
      return fail(502, "read_failed");
    }
  }

  return fail(400, "bad_action");
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return fail(403, "forbidden");
  const action = request.nextUrl.searchParams.get("action");
  const roomKey = roomFrom(request);
  const creates = action === "put" || action === "log";
  // A read first, so a key that already opens a room is never turned away: the
  // cap counts the rooms an address opens, not the work it already has inside one.
  let found = roomKey ? await resolveRoom(roomKey, false) : null;
  if (!found && roomKey && creates) {
    if (await overRoomCreateCap(clientIp(request))) return roomLimit();
    found = await resolveRoom(roomKey, true);
  }
  const headerRoom = found?.id ?? null;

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
    if (await overRate(room, "put")) return fail(429, "rate_limited");
    if ((await roomBytes(room)) + file.size > MAX_ROOM_BYTES) return fail(413, "room_full");

    const name = cleanFileName(String(form.get("name") || file.name || "file"));
    const pathname = `khulwa/${room}/${kind}/${Date.now()}-${name}`;
    try {
      const stored = await put(pathname, file, {
        access: "private",
        contentType: file.type || "application/octet-stream",
        addRandomSuffix: false,
      });
      return Response.json(
        {
          id: fileId(stored.pathname, room),
          name,
          kind,
          size: file.size,
          uploadedAt: new Date().toISOString(),
        },
        { headers: PRIVATE },
      );
    } catch (error) {
      console.error("[khulwa] put failed", String(error));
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
    if (!room) return fail(401, "no_room");
    const pathname = normalisePath(room, typeof payload.path === "string" ? payload.path : "", roomKey ?? "");
    if (!pathname) return fail(400, "bad_request");
    if (await overRate(room, "outline")) return fail(429, "rate_limited");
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
      return Response.json({ chapters }, { headers: PRIVATE });
    } catch (error) {
      console.error("[khulwa] outline failed", String(error));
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
    if (!room) return fail(401, "no_room");
    const pathname = normalisePath(room, typeof payload.path === "string" ? payload.path : "", roomKey ?? "");
    const label = typeof payload.label === "string" ? payload.label.slice(0, 120) : "";
    if (!pathname || !label) {
      return fail(400, "bad_request");
    }
    if (await overRate(room, "exam")) return fail(429, "rate_limited");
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
      return Response.json(
        {
          title: typeof parsed?.title === "string" ? parsed.title : label,
          scope: label,
          questions,
        },
        { headers: PRIVATE },
      );
    } catch (error) {
      console.error("[khulwa] exam failed", String(error));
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
    // this branch writes to the store and used to have no ceiling at all
    if (await overRate(room, "log")) return fail(429, "rate_limited");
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
      return Response.json({ saved: true, record }, { headers: PRIVATE });
    } catch (error) {
      console.error("[khulwa] log write failed", String(error));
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
    const pathnames = Array.isArray(payload.pathnames)
      ? payload.pathnames.filter((value): value is string => typeof value === "string")
      : [];
    if (pathnames.length === 0 || pathnames.length > MAX_DELETE_BATCH) return fail(400, "bad_request");
    const cleaned = pathnames.map((pathname) => normalisePath(room, pathname, roomKey ?? ""));
    if (cleaned.some((pathname) => !pathname)) return fail(400, "bad_path");
    try {
      await del(cleaned as string[]);
      return Response.json({ deleted: pathnames.length });
    } catch (error) {
      console.error("[khulwa] delete failed", String(error));
      return fail(502, "delete_failed");
    }
  }


  if (action === "rotate") {
    // The room keeps its identity and its files; only the key that opens it
    // changes, in one write. Nothing is copied, so nothing can be lost, and the
    // old key stops matching the moment the new one starts.
    const room = headerRoom;
    if (!room) return fail(401, "no_room");
    try {
      const next = await rotateRoomKey(room, roomKey ?? "");
      return Response.json({ room: next });
    } catch (error) {
      console.error("[khulwa] rotate failed", safeError(error));
      return fail(502, "rotate_failed");
    }
  }

  return fail(400, "bad_action");
}
