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
import { isAllowedOrigin } from "@/lib/ai/guards";
import { canTryFallback, clientKeysFrom, cloudflareModel, FREE_EXTRA_BUDGET_MS, groqModel, hasFreeExtras, hasOpenRouter, hasTextFallbacks, hasThirdPartyFallbacks, openRouterChoice, providerChain, tryTextFallback, THIRD_PARTY_BUDGET_MS, type Provider, type ProviderAttempt, type TextMessage, type FallbackResult } from "@/lib/ai/fallback";
import { aiVisitor } from "@/lib/ai/visitor";
import { openRouterChatModels, type ChatModel } from "@/lib/ai/models";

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
/** Cap the buffered reply before it is parsed. */
const RAW_KEEP = 200_000;

/** Tells the UI whether a key exists, without ever exposing it. */
export async function GET(request: NextRequest) {
  const groq = groqModel();
  const candidates: ChatModel[] = [
    ...(hasOpenRouter() ? openRouterChatModels.map((m): ChatModel => ({ ...m, provider: "openrouter" })) : []),
    ...(groq ? [{ id: "groq", label: groq === "openai/gpt-oss-20b" ? "GPT-OSS 20B · Groq" : `${groq} · Groq`, provider: "groq" as const }] : []),
    ...(isAiConfigured() ? [{ id: "gemini", label: AI_MODEL, provider: "gemini" as const }] : []),
  ];
  const routerActive = hasOpenRouter();
  const cloudflare = cloudflareModel();
  return aiVisitor(request).attach(Response.json({
    provider: routerActive ? "openrouter" : groq ? "groq" : cloudflare ? "cloudflare" : AI_PROVIDER,
    model: routerActive ? process.env.OPENROUTER_MODEL?.trim() : groq ?? cloudflare ?? AI_MODEL,
    configured: isAiConfigured() || hasTextFallbacks(),
    models: candidates,
    // The whole chain in the order Auto walks it, so the page can show all four
    // providers and which of them this deployment can reach.
    providers: providerChain(),
  }));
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
  try {
    return await handle(request);
  } catch (error) {
    // A thrown exception must still reach the visitor as a message, never as a
    // spinner or an HTML error page the browser cannot read.
    console.error("[ai] unhandled", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: "upstream" }, { status: 500 });
  }
}

async function handle(request: NextRequest) {
  // 1. Only this site may call the route.
  if (!isAllowedOrigin(request)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  // Check the IP and optional signed anonymous browser quota before calling AI.
  const visitor = aiVisitor(request);
  const verdict = visitor.limit();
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

  const messages: TextMessage[] = [{ role: "system", content: AI_SYSTEM_PROMPT }, ...trimmed.map((m): TextMessage => ({
    role: m.role === "assistant" ? "assistant" : "user", content: String(m.content),
  }))];
  const selected = (payload as { model?: unknown } | null)?.model ?? "auto";
  if (typeof selected !== "string") return visitor.attach(fail(400, "bad_request"));
  const specific = openRouterChoice(selected);
  const clientKeys = clientKeysFrom((payload as { keys?: unknown } | null)?.keys);

  /**
   * One clock for the whole chain. Vercel ends the function at 60s, and a reply
   * that arrives after that is no reply: the visitor only sees a spinner. So
   * every attempt draws from this budget, and whatever is left when it runs out
   * comes back as a classified error with the reasons, never as a wait.
   */
  const chainStarted = Date.now();
  const CHAIN_BUDGET_MS = 40_000;
  const remaining = () => Math.max(0, CHAIN_BUDGET_MS - (Date.now() - chainStarted));
  const trace: ProviderAttempt[] = [];
  const failed = (status: number, code: string) => Response.json({ error: code, attempts: trace }, { status });

  // Nothing to call at all: say so now instead of spending the chain's clock.
  if (!isAiConfigured() && !clientKeys.gemini && !hasTextFallbacks(clientKeys) && !hasFreeExtras(clientKeys) && !hasThirdPartyFallbacks(clientKeys)) {
    return visitor.attach(failed(503, "not_configured"));
  }
  const okText = (r: Extract<FallbackResult, { kind: "ok" }>) => new Response(r.text, { headers: {
    "Content-Type": "text/plain; charset=utf-8", "X-Nexus-AI": `provider=${r.provider}`,
  } });
  const result = (r: FallbackResult) => {
    if (r.kind === "blocked") return fail(422, "blocked");
    if (r.kind === "unavailable") return fail(503, "all_ai_unavailable");
    return new Response(r.text, { headers: {
      "Content-Type": "text/plain; charset=utf-8", "X-Nexus-AI": `provider=${r.provider}`,
    } });
  };
  /**
   * A visitor may pin one provider to try it. Then nothing else is called: a
   * refusal comes back as an error that names the reason, never as a silent
   * reroute to a provider they did not pick. Auto is untouched.
   */
  const forcedRaw = (payload as { provider?: unknown } | null)?.provider;
  if (forcedRaw !== undefined && forcedRaw !== null && typeof forcedRaw !== "string") return visitor.attach(fail(400, "bad_request"));
  const forced = typeof forcedRaw === "string" && forcedRaw !== "auto" && forcedRaw.trim() ? forcedRaw.trim() : null;
  if (forced && !providerChain().some((provider) => provider.id === forced)) return visitor.attach(fail(400, "bad_request"));
  if (forced === "gemini") {
    return visitor.attach(await fromGemini(messages.slice(1), request.signal, false, remaining(), clientKeys.gemini));
  }
  if (forced) {
    // A provider this deployment has no key for is not "unavailable by chance":
    // say that plainly instead of spending a request to find out.
    if (!providerChain().find((provider) => provider.id === forced)?.ready) {
      return visitor.attach(fail(400, "provider_not_ready"));
    }
    const only = await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, forced as Provider, forced === "openrouter" ? specific?.id : undefined, remaining(), trace, clientKeys);
    if (only.kind === "ok") return visitor.attach(okText(only));
    return visitor.attach(failed(only.kind === "blocked" ? 400 : 503, only.kind === "blocked" ? "blocked" : "provider_failed"));
  }
  if (selected === "groq") {
    if (!groqModel(clientKeys)) return visitor.attach(fail(400, "provider_unavailable"));
    return visitor.attach(result(await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "groq", undefined, remaining(), trace, clientKeys)));
  }
  if (selected !== "auto" && selected !== "gemini") {
    if (!specific || !hasOpenRouter(clientKeys)) return visitor.attach(fail(400, "provider_unavailable"));
    return visitor.attach(result(await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "openrouter", specific.id, remaining(), trace, clientKeys)));
  }
  if (selected === "auto" && hasOpenRouter(clientKeys) && remaining() > 3000) {
    const alternate = await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "openrouter", undefined, remaining(), trace, clientKeys);
    if (alternate.kind !== "unavailable") return visitor.attach(result(alternate));
  }
  if (selected === "auto") {
    if (remaining() > 3000) {
      const next = await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "groq", undefined, remaining(), trace, clientKeys);
      if (next.kind !== "unavailable") return visitor.attach(result(next));
    }
    if (remaining() > 3000) {
      const workers = await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "cloudflare", undefined, remaining(), trace, clientKeys);
      if (workers.kind !== "unavailable") return visitor.attach(result(workers));
    }
  }
  let primary: Response;
  try {
    primary = await fromGemini(messages.slice(1), request.signal, selected === "auto" && hasTextFallbacks(clientKeys), remaining(), clientKeys.gemini);
  } catch {
    primary = fail(502, "upstream");
  }
  if (primary.ok || selected === "gemini" || (!hasTextFallbacks(clientKeys) && !hasFreeExtras(clientKeys) && !hasThirdPartyFallbacks(clientKeys))) return visitor.attach(primary);
  const reason = (await primary.clone().json() as { error: string }).error;
  if (!canTryFallback(reason)) return visitor.attach(primary);
  if (selected === "auto" && hasFreeExtras(clientKeys) && remaining() > 3000) {
    // Free-plan providers that need no card: after Gemini, on a short budget.
    const free = await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "free", undefined, Math.min(FREE_EXTRA_BUDGET_MS, remaining()), trace, clientKeys);
    if (free.kind !== "unavailable") return visitor.attach(result(free));
  }
  if (selected === "auto" && hasThirdPartyFallbacks(clientKeys) && remaining() > 3000) {
    // Last resort: the third-party "free token" routers, tried only after every
    // trusted provider has failed, on one short shared budget so a dead one can
    // never stretch the wait.
    const extra = await tryTextFallback(messages, AI_MAX_OUTPUT_TOKENS, request.signal, undefined, "extras", undefined, Math.min(THIRD_PARTY_BUDGET_MS, remaining()), trace, clientKeys);
    if (extra.kind !== "unavailable") return visitor.attach(result(extra));
  }
  return visitor.attach(failed(503, "all_ai_unavailable"));
}

async function fromGemini(messages: TextMessage[], signal: AbortSignal, fastFail: boolean, budgetMs = 50_000, clientKey?: string) {
  const apiKey = getApiKey() ?? (clientKey?.trim() || null);
  if (!apiKey) return fail(503, "not_configured");
  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  const abort = new AbortController();
  const startup = setTimeout(() => abort.abort(), Math.max(4_000, Math.min(fastFail ? 16_000 : 49_000, budgetMs)));
  const upstreamSignal = AbortSignal.any([signal, abort.signal, AbortSignal.timeout(Math.max(5_000, budgetMs))]);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    AI_MODEL,
  )}:streamGenerateContent?alt=sse`;

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
        generationConfig: { temperature: 0.7, maxOutputTokens: AI_MAX_OUTPUT_TOKENS },
      }),
      signal: upstreamSignal,
    });
  } catch {
    clearTimeout(startup);
    console.error("[ai] upstream fetch failed");
    return fail(502, "upstream");
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  const meta: UpstreamMeta = { status: upstream.status, contentType, mode: "unknown", sawCandidate: false };

  if (!upstream.ok || !upstream.body) {
    clearTimeout(startup);
    void upstream.body?.cancel().catch(() => {});
    console.info("[ai] upstream rejected", upstream.status, contentType);
    return fail(upstream.status === 429 ? 503 : 502, friendlyStatus(upstream.status));
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let sseBuffer = "";
  let primedText = "";
  let streamEnded = false;
  const deadline = Date.now() + (fastFail ? 16_000 : PRIME_TIMEOUT_MS);

  // Prime: read until the first text arrives, the stream ends, or we time out.
  // Nothing is sent to the client before this, so a silent upstream can still
  // become a real error status instead of a 200 with an empty body.
  while (!primedText && !streamEnded && Date.now() < deadline) {
    let part;
    try { part = await reader.read(); } catch { clearTimeout(startup); return fail(502, "upstream"); }
    const { done, value } = part;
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
    clearTimeout(startup);
    console.error(
      "[ai] no text from upstream",
      JSON.stringify({
        status: meta.status,
        contentType: meta.contentType,
        mode: meta.mode,
        finishReason: meta.finishReason,
        blockReason: meta.blockReason,
        upstreamError: Boolean(meta.upstreamError),

      }),
    );

    if (meta.upstreamError) return fail(502, "upstream");
    if (meta.blockReason) return fail(502, "blocked");
    if (meta.finishReason) return fail(502, "empty_reply");
    return fail(502, "empty_reply");
  }

  clearTimeout(startup);
  // Never switch provider after returning the first content.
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
      "X-Nexus-AI": `provider=gemini;model=${AI_MODEL};mode=${meta.mode}`,
    },
  });
}
