import type { NextRequest } from "next/server";
import { AI_ALLOWED_HOSTS_ENV, AI_RATE_LIMIT_PER_DAY, AI_RATE_LIMIT_PER_MINUTE } from "@/lib/ai/config";

/**
 * Origin guard.
 *
 * A browser POST always carries Origin, so we require it (or a Referer) and
 * require its host to be one of: the request's own Host, a host listed in
 * NEXUS_ALLOWED_HOSTS, or localhost for local development.
 */
export function isAllowedOrigin(request: NextRequest): boolean {
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source) return false;

  let sourceHost: string;
  try {
    sourceHost = new URL(source).host.toLowerCase();
  } catch {
    return false;
  }

  const hostname = sourceHost.split(":")[0];
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") return true;

  const allowed = new Set<string>();
  const selfHost = request.headers.get("host");
  if (selfHost) allowed.add(selfHost.toLowerCase());

  const configured = process.env[AI_ALLOWED_HOSTS_ENV];
  if (configured) {
    configured
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
      .forEach((entry) => allowed.add(entry));
  }

  return allowed.has(sourceHost);
}

/** Best-effort client IP behind a proxy; falls back to a single shared bucket. */
export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || request.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

interface Bucket {
  minute: number[];
  day: number[];
}

const buckets = new Map<string, Bucket>();
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const MAX_BUCKETS = 5000;

export interface RateVerdict {
  allowed: boolean;
  retryAfterSeconds: number;
  limit: "minute" | "day" | null;
}

/**
 * Sliding window, in memory. On a serverless platform each instance keeps its
 * own counters, so this is a first line of defence rather than a guarantee.
 */
export function checkRateLimit(ip: string, now = Date.now()): RateVerdict {
  if (buckets.size > MAX_BUCKETS) {
    for (const [key, bucket] of buckets) {
      if (bucket.day.every((stamp) => now - stamp > DAY_MS)) buckets.delete(key);
    }
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }

  const bucket = buckets.get(ip) ?? { minute: [], day: [] };
  bucket.minute = bucket.minute.filter((stamp) => now - stamp < MINUTE_MS);
  bucket.day = bucket.day.filter((stamp) => now - stamp < DAY_MS);

  if (bucket.minute.length >= AI_RATE_LIMIT_PER_MINUTE) {
    const oldest = bucket.minute[0] ?? now;
    buckets.set(ip, bucket);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((MINUTE_MS - (now - oldest)) / 1000)),
      limit: "minute",
    };
  }

  if (bucket.day.length >= AI_RATE_LIMIT_PER_DAY) {
    const oldest = bucket.day[0] ?? now;
    buckets.set(ip, bucket);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((DAY_MS - (now - oldest)) / 1000)),
      limit: "day",
    };
  }

  bucket.minute.push(now);
  bucket.day.push(now);
  buckets.set(ip, bucket);
  return { allowed: true, retryAfterSeconds: 0, limit: null };
}
