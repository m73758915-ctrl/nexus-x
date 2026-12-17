import type { NextRequest } from "next/server";
import { del, get, list, put } from "@vercel/blob";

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

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const action = params.get("action");
  const room = readRoom(params.get("room"));
  if (!room) return fail(400, "bad_room");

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
      return Response.json({ room, files: found });
    } catch (error) {
      console.error("[khulwa] list failed", String(error));
      return fail(502, "list_failed");
    }
  }

  if (action === "file") {
    const pathname = params.get("path") ?? "";
    if (!pathname.startsWith(`khulwa/${room}/`) || pathname.includes("..")) return fail(400, "bad_path");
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
      console.error("[khulwa] read failed", String(error));
      return fail(502, "read_failed");
    }
  }

  return fail(400, "bad_action");
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return fail(403, "forbidden");
  const action = request.nextUrl.searchParams.get("action");

  if (action === "put") {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail(400, "bad_request");
    }
    const room = readRoom(typeof form.get("room") === "string" ? (form.get("room") as string) : null);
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
      console.error("[khulwa] put failed", String(error));
      return fail(502, "put_failed");
    }
  }

  if (action === "delete") {
    let payload: { room?: unknown; pathnames?: unknown };
    try {
      payload = (await request.json()) as { room?: unknown; pathnames?: unknown };
    } catch {
      return fail(400, "bad_request");
    }
    const room = readRoom(typeof payload.room === "string" ? payload.room : null);
    if (!room) return fail(400, "bad_room");
    const pathnames = Array.isArray(payload.pathnames)
      ? payload.pathnames.filter((value): value is string => typeof value === "string")
      : [];
    if (pathnames.length === 0 || pathnames.length > MAX_DELETE_BATCH) return fail(400, "bad_request");
    if (pathnames.some((pathname) => !pathname.startsWith(`khulwa/${room}/`) || pathname.includes(".."))) {
      return fail(400, "bad_path");
    }
    try {
      await del(pathnames);
      return Response.json({ deleted: pathnames.length });
    } catch (error) {
      console.error("[khulwa] delete failed", String(error));
      return fail(502, "delete_failed");
    }
  }

  return fail(400, "bad_action");
}
