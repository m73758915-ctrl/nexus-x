import { NextRequest } from "next/server";
import {
  AI_MAX_INPUT_CHARS,
  AI_MAX_TURNS,
  AI_MODEL,
  AI_PROVIDER,
  AI_SYSTEM_PROMPT,
  getApiKey,
  isAiConfigured,
} from "@/lib/ai/config";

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
  const apiKey = getApiKey();
  if (!apiKey) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const rawMessages = (payload as { messages?: IncomingMessage[] } | null)?.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const contents = rawMessages
    .filter(
      (message) =>
        (message?.role === "user" || message?.role === "assistant") &&
        typeof message?.content === "string" &&
        message.content.trim().length > 0,
    )
    .slice(-AI_MAX_TURNS)
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: String(message.content).slice(0, AI_MAX_INPUT_CHARS) }],
    }));

  if (contents.length === 0) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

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
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
      }),
      signal: request.signal,
    });
  } catch {
    return Response.json({ error: "upstream" }, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    // The provider's message can contain request details; keep only the status.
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
                /* a partial or non-JSON keepalive line: ignore it */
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
