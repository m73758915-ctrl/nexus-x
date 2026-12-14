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

interface IncomingMessage {
  role?: unknown;
  content?: unknown;
}

/** Tells the UI whether a key exists, without ever exposing it. */
export async function GET() {
  return Response.json({
    provider: AI_PROVIDER,
    model: AI_MODEL,
    configured: isAiConfigured(),
  });
}

function friendlyStatus(status: number): string {
  if (status === 400 || status === 401 || status === 403) return "invalid_key";
  if (status === 429) return "rate_limited";
  return "upstream";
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
        error: "rate_limited",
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
  let payload: unknown;
  try {
    payload = await request.json();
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
      signal: request.signal,
    });
  } catch {
    return Response.json({ error: "upstream" }, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    // Only a mapped code goes back to the client — never the provider's text,
    // which can echo request details.
    return Response.json({ error: friendlyStatus(upstream.status) }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          buffer = buffer.replace(/\r\n/g, "\n");

          let boundary = buffer.indexOf("\n\n");
          while (boundary !== -1) {
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf("\n\n");

            const dataLines = event
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim());

            for (const line of dataLines) {
              if (!line || line === "[DONE]") continue;
              try {
                const parsed = JSON.parse(line) as {
                  candidates?: { content?: { parts?: { text?: string }[] } }[];
                  promptFeedback?: { blockReason?: string };
                };
                const text = parsed.candidates?.[0]?.content?.parts
                  ?.map((part) => part.text ?? "")
                  .join("");
                if (text) controller.enqueue(encoder.encode(text));
                if (parsed.promptFeedback?.blockReason) {
                  controller.enqueue(encoder.encode("\n\n[blocked]"));
                }
              } catch {
                /* partial or non-JSON keepalive line */
              }
            }
          }
        }
      } catch {
        /* client disconnected or upstream aborted */
      } finally {
        controller.close();
        reader.releaseLock();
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
    },
  });
}
