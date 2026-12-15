import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { checkRateLimit, clientIp } from "@/lib/ai/guards";

const COOKIE = "nexus-ai-visitor";
const ttl = 86400;
const digest = (id: string, secret: string) => createHmac("sha256", secret).update(id).digest("base64url");

/** A best-effort browser bucket, in addition to the harder-to-reset IP limit. */
export function aiVisitor(request: NextRequest) {
  const secret = process.env.NEXUS_AI_VISITOR_SECRET;
  const saved = request.cookies.get(COOKIE)?.value;
  let id: string | undefined;
  let cookie: string | undefined;
  if (secret && secret.length >= 32) {
    if (saved && /^[\w-]{22}\.[\w-]{43}$/.test(saved)) {
      const [candidate, mac] = saved.split(".");
      if (timingSafeEqual(Buffer.from(mac), Buffer.from(digest(candidate, secret)))) id = candidate;
    }
    if (!id) {
      id = randomBytes(16).toString("base64url");
      cookie = `${COOKIE}=${id}.${digest(id, secret)}; Max-Age=${ttl}; Path=/api/ai; HttpOnly; SameSite=Strict${request.nextUrl.protocol === "https:" ? "; Secure" : ""}`;
    }
  }
  function attach<T extends Response>(response: T): T {
    response.headers.set("Cache-Control", "no-store");
    if (cookie) response.headers.append("Set-Cookie", cookie);
    return response;
  }
  function limit() {
    const ip = checkRateLimit(`ip:${clientIp(request)}`);
    if (!ip.allowed || !id) return ip;
    return checkRateLimit(`visitor:${id}`);
  }
  return { attach, limit };
}
