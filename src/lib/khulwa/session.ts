import { createHmac, randomBytes, timingSafeEqual } from "crypto";

/**
 * One session per device.
 *
 * The room code used to be the key on every request. It is now only a pairing
 * key: a device sends it once, gets a signed cookie back, and every later
 * request carries the cookie instead. The code itself stops travelling.
 *
 * The cookie is not a row in a database. It is a small signed payload — room,
 * device id, when it paired — that the server can verify without reading
 * anything. What makes a device killable is the room's registry: revoking writes
 * a timestamp there, and the signature check alone no longer opens the room.
 */

export const SESSION_COOKIE = "khulwa_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365;

export interface SessionPayload {
  /** the room this device belongs to */
  r: string;
  /** this device's own id, random, never the code */
  d: string;
  /** when it paired, ms */
  i: number;
}

function secret(): string {
  // Falls back to the store token that already exists in this project, so the
  // section works without another secret to keep. Rotating that token would end
  // every session, which is a safe direction to fail.
  return process.env.KHULWA_SESSION_SECRET ?? process.env.BLOB_READ_WRITE_TOKEN ?? "khulwa-local-dev";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function signSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readSession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = sign(body);
  const given = Buffer.from(mac);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (typeof parsed.r !== "string" || typeof parsed.d !== "string" || typeof parsed.i !== "number") return null;
    return { r: parsed.r, d: parsed.d, i: parsed.i };
  } catch {
    return null;
  }
}

export function newDeviceId(): string {
  return randomBytes(9).toString("hex");
}

/** A name he can recognise in the list, taken from what the browser says it is. */
export function deviceLabel(userAgent: string | null): string {
  const ua = userAgent ?? "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua) && !/Chromium/.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const platform = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Macintosh/.test(ua)
          ? "Mac"
          : /Windows/.test(ua)
            ? "Windows"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
  return platform ? `${browser} · ${platform}` : browser;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}`;
}

export function clearedCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
