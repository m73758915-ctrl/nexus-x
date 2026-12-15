import { NextRequest } from "next/server";
import {
  AI_MAX_MESSAGE_CHARS,
  AI_MAX_OUTPUT_TOKENS,
  AI_MAX_TOTAL_CHARS,
  AI_MAX_TURNS,
  AI_MODEL,
  AI_PROVIDER,
  AI_SYSTEM_PROMPT,
  getApiKey,
  isAiConfigured,
} from "@/lib/ai/config";
import { checkRateLimit, clientIp, isAllowedOrigin } from "@/lib/ai/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Room for a slow first token; Vercel's default is far shorter than this. */
export const maxDuration = 60;

interface IncomingMessage {
  role?: unknown;
  content?: unknown;
}

/** How long we wait for the first piece of text before giving up on a reply. */
const PRIME_TIMEOUT_MS = 25_000;
/** Largest request body we will even look at: a few long messages, nothing more. */
const MAX_BODY_BYTES = 64 * 1024;
/** How much of the raw upstream body we keep for diagnostics. */
const RAW_KEEP = 200_000;
const RAW_SAMPLE = 600;

/** Tells the UI whether a key exists, without ever exposing it. */
export async function GET() {
  return Response.json({
    provider: AI_PROVIDER,
    model: AI_MODEL,
    configured: isAiConfigured(),
  });
}

function friendlyStatus(status: number): string {
  if (status === 404) return "model_missing";
  if (status === 400 || status === 401 || status === 403) return "invalid_key";
  if (status === 429) return "provider_quota";
  return "upstream";
}

/** Google never echoes a key, but strip anything key-shaped before it leaves the server. */
function redact(text: string): string {
  return text.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]").replace(/key=[^&\s"]+/g, "key=[redacted]");
}

interface UpstreamMeta {
  status: number;
  contentType: string;
  mode: "sse" | "json" | "unknown";
  sample: string;
  finishReason?: string;
  blockReason?: string;
  upstreamError?: string;
  sawCandidate: boolean;
}

function noteFinish(meta: UpstreamMeta, finishReason?: string) {
  if (finishReason && !meta.finishReason) meta.finishReason = finishReason;
}

/** Reads one GenerateContentResponse object: text parts, block reasons and error objects. */
function textFromPayload(payload: unknown, meta: UpstreamMeta): string {
  if (!payload || typeof payload !== "object") return "";
  const obj = payload as {
    candidates?: {
      content?: { parts?: { text?: string; thought?: boolean }[] };
      finishReason?: string;
    }[];
    promptFeedback?: { blockReason?: string };
    error?: { code?: number; message?: string; status?: string };
  };

  if (obj.error) {
    meta.upstreamError = redact(obj.error.message || obj.error.status || "upstream error");
    return "";
  }

  if (obj.promptFeedback?.blockReason && !meta.blockReason) {
    meta.blockReason = obj.promptFeedback.blockReason;
  }

  const candidate = obj.candidates?.[0];
  noteFinish(meta, candidate?.finishReason);
  const parts = candidate?.content?.parts;
  if (!parts) return "";
  meta.sawCandidate = true;
  return parts.map((part) => (typeof part?.text === "string" ? part.text : "")).join("");
}

/** Pulls every complete SSE event out of the buffer and leaves the remainder behind. */
function drainSse(buffer: string, meta: UpstreamMeta): { rest: string; text: string } {
  let rest = buffer;
  let text = "";
  for (;;) {
    const boundary = rest.indexOf("\n\n");
    if (boundary === -1) break;
    const event = rest.slice(0, boundary);
    rest = rest.slice(boundary + 2);
    const data = event
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter((line) => line.length > 0 && line !== "[DONE]");
    for (const line of data) {
      try {
        text += textFromPayload(JSON.parse(line), meta);
      } catch {
        /* keepalive or a partial line: the next read completes it */
      }
    }
  }
  return { rest, text };
}

/** Some responses come back as one JSON array instead of SSE. */
function textFromJsonBody(body: string, meta: UpstreamMeta): string {
  const attempts = [body];
  const trimmedBody = body.trim().replace(/,\s*$/, "");
  if (!trimmedBody.startsWith("[")) attempts.push(`[${trimmedBody}]`);

  for (const attempt of attempts) {
    try {
      const parsed = JSON.parse(attempt) as unknown;
      const list = Array.isArray(parsed) ? parsed : [parsed];
      let text = "";
      for (const item of list) text += textFromPayload(item, meta);
      if (text || meta.upstreamError || meta.blockReason) return text;
    } catch {
      /* try the next shape */
    }
  }
  return "";
}

/**
 * A failure leaves the server as one classified code and nothing else.
 *
 * Upstream status, content type, finish reason, raw samples and Google's own
 * error text all stay in the server log: they help whoever is probing the
 * route more than they help the visitor, and the chat UI already has a clear
 * message for every code.
 */
function fail(status: number, code: string): Response {
  return Response.json({ error: code }, { status });
}

export async function POST(request: NextRequest) {
  // 1. Only this site may call the route.
  if (!isAllowedOrigin(request)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  // 2. Per-IP sliding window, before anything expensive happens.
  const verdict = checkRateLimit(clientIp(request));
  if (!verdict.allowed) {
    return Response.json(
      {
        error: verdict.limit === "day" ? "daily_limit" : "rate_limited",
        limit: verdict.limit,
        message:
          verdict.limit === "day"
            ? "وصلت للحد اليومي المجاني للمحادثة. جرّب غداً، أو استخدم الأدوات المحلية."
            : "أرسلت طلبات كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.",
      },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSeconds) } },
    );
  }

  // 3. Input is re-validated here: the client is never trusted.
  //    Oversized bodies are refused before they are parsed, so a huge payload
  //    never reaches the JSON parser or the provider.
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return Response.json({ error: "bad_request" }, { status: 413 });
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) {
      return Response.json({ error: "bad_request" }, { status: 413 });
    }
    payload = JSON.parse(body);
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const rawMessages = (payload as { messages?: IncomingMessage[] } | null)?.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > AI_MAX_TURNS * 2) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const usable = rawMessages.filter(
    (message) =>
      (message?.role === "user" || message?.role === "assistant") &&
      typeof message?.content === "string" &&
      message.content.trim().length > 0 &&
      message.content.length <= AI_MAX_MESSAGE_CHARS,
  );

  const trimmed = usable.slice(-AI_MAX_TURNS);
  const totalChars = trimmed.reduce((sum, message) => sum + String(message.content).length, 0);

  if (trimmed.length === 0 || totalChars > AI_MAX_TOTAL_CHARS) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  // 4. The key lives on the server only.
  const apiKey = getApiKey();
  if (!apiKey) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  const contents = trimmed.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: String(message.content) }],
  }));

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    AI_MODEL,
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
        generationConfig: { temperature: 0.7, maxOutputTokens: AI_MAX_OUTPUT_TOKENS },
      }),
      signal: AbortSignal.timeout(50_000),
    });
  } catch (error) {
    console.error("[ai] upstream fetch failed", String(error));
    return fail(502, "upstream");
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  const meta: UpstreamMeta = { status: upstream.status, contentType, mode: "unknown", sample: "", sawCandidate: false };

  if (!upstream.ok || !upstream.body) {
    let detail = "";
    try {
      detail = redact((await upstream.text()).slice(0, 1200));
    } catch {
      /* body unavailable */
    }
    console.error("[ai] upstream rejected", upstream.status, contentType, detail.slice(0, RAW_SAMPLE));
    return fail(upstream.status === 429 ? 503 : 502, friendlyStatus(upstream.status));
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let sseBuffer = "";
  let primedText = "";
  let streamEnded = false;
  const deadline = Date.now() + PRIME_TIMEOUT_MS;

  // Prime: read until the first text arrives, the stream ends, or we time out.
  // Nothing is sent to the client before this, so a silent upstream can still
  // become a real error status instead of a 200 with an empty body.
  while (!primedText && !streamEnded && Date.now() < deadline) {
    const { done, value } = await reader.read();
    if (done) {
      streamEnded = true;
      break;
    }
    const chunk = decoder.decode(value, { stream: true });
    if (raw.length < RAW_KEEP) raw += chunk;
    if (meta.mode === "unknown") {
      const trimmedChunk = chunk.trimStart();
      if (chunk.includes("data:")) meta.mode = "sse";
      else if (trimmedChunk.startsWith("[") || trimmedChunk.startsWith("{")) meta.mode = "json";
      meta.sample = raw.slice(0, RAW_SAMPLE);
    }
    if (meta.mode === "sse") {
      sseBuffer += chunk.replace(/\r\n/g, "\n");
      const drained = drainSse(sseBuffer, meta);
      sseBuffer = drained.rest;
      primedText += drained.text;
    }
  }

  if (!primedText && meta.mode === "json") {
    primedText = textFromJsonBody(raw, meta);
  }

  if (!primedText) {
    try {
      reader.cancel().catch(() => {});
    } catch {
      /* already closed */
    }
    const sample = (raw || sseBuffer).slice(0, RAW_SAMPLE);
    console.error(
      "[ai] no text from upstream",
      JSON.stringify({
        status: meta.status,
        contentType: meta.contentType,
        mode: meta.mode,
        finishReason: meta.finishReason,
        blockReason: meta.blockReason,
        upstreamError: meta.upstreamError,
        sample,
      }),
    );

    if (meta.upstreamError) return fail(502, "upstream");
    if (meta.blockReason) return fail(502, "blocked");
    if (meta.finishReason) return fail(502, "empty_reply");
    return fail(502, "empty_reply");
  }

  // Text arrived: stream it, then keep streaming the rest of the reply.
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(primedText));
        if (meta.mode === "sse") {
          while (!streamEnded) {
            const { done, value } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
            const drained = drainSse(sseBuffer, meta);
            sseBuffer = drained.rest;
            if (drained.text) controller.enqueue(encoder.encode(drained.text));
          }
        } else {
          // Non-SSE bodies only parse once complete: read the remainder and emit it whole.
          while (!streamEnded) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            if (raw.length < RAW_KEEP) raw += chunk;
          }
          const tail = textFromJsonBody(raw, meta);
          const already = primedText;
          if (tail.length > already.length && tail.startsWith(already)) {
            controller.enqueue(encoder.encode(tail.slice(already.length)));
          }
        }
      } catch (error) {
        console.error("[ai] stream error", String(error));
      } finally {
        controller.close();
        try {
          reader.releaseLock();
        } catch {
          /* already released */
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Nexus-AI": `model=${AI_MODEL};mode=${meta.mode}`,
    },
  });
}
