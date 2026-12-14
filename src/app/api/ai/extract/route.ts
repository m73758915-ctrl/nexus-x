import { NextRequest } from "next/server";
import {
  AI_EXTRACT_MAX_BYTES,
  AI_EXTRACT_MAX_OUTPUT_TOKENS,
  AI_MODEL,
  AI_PROVIDER,
  getApiKey,
} from "@/lib/ai/config";
import { checkRateLimit, clientIp, isAllowedOrigin } from "@/lib/ai/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Types Gemini reads directly. Anything else is refused before it costs a request. */
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

const PROMPT = [
  "أنت أداة استخراج نص من صور وصفحات. مهمتك نسخ النص الظاهر فقط.",
  "أعد كل نص مقروء كما هو، بنفس لغته الأصلية وترتيبه، بلا شرح ولا تعليق ولا إضافات من عندك.",
  "إذا كانت الصفحة قائمة مصطلحات وتعريفات، اجعل كل مصطلح في سطر بالصيغة: المصطلح — التعريف.",
  "وإلا فأعد النص عاديًا مع الحفاظ على فواصل الأسطر.",
  "إذا لم يكن في الملف نص مقروء، أعد text فارغًا.",
  "إذا كان المستند أكثر من ٦ صفحات، اقرأ أول ٦ صفحات فقط واذكر ذلك في pagesRead.",
  'أعد النتيجة بصيغة JSON فقط بهذا الشكل: {"pagesRead":"1-3","totalPages":12,"text":"..."}',
].join("\n");

interface ExtractBody {
  fileName?: unknown;
  mimeType?: unknown;
  data?: unknown;
}

function fail(status: number, code: string, message?: string): Response {
  return Response.json(message ? { error: code, message } : { error: code }, { status });
}

/** Pulls the first JSON object out of a model reply that may be wrapped in prose or fences. */
function readPayload(raw: string): { text: string; pagesRead?: string; totalPages?: number } {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
        text?: unknown;
        pagesRead?: unknown;
        totalPages?: unknown;
      };
      if (typeof parsed.text === "string") {
        return {
          text: parsed.text,
          pagesRead: typeof parsed.pagesRead === "string" ? parsed.pagesRead : undefined,
          totalPages: typeof parsed.totalPages === "number" ? parsed.totalPages : undefined,
        };
      }
    } catch {
      /* fall through to the plain-text path */
    }
  }
  return { text: cleaned };
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) return fail(403, "forbidden");

  const verdict = checkRateLimit(clientIp(request));
  if (!verdict.allowed) {
    return Response.json(
      {
        error: "rate_limited",
        message:
          verdict.limit === "day"
            ? "وصلت للحد اليومي المجاني للاستخراج. جرّب غداً."
            : "طلبات كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.",
      },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSeconds) } },
    );
  }

  let body: ExtractBody;
  try {
    body = (await request.json()) as ExtractBody;
  } catch {
    return fail(400, "bad_request");
  }

  const mimeType = typeof body.mimeType === "string" ? body.mimeType.toLowerCase() : "";
  const data = typeof body.data === "string" ? body.data.replace(/^data:[^;]+;base64,/, "") : "";

  if (!ALLOWED_TYPES.has(mimeType)) return fail(415, "unsupported_type");
  if (!data) return fail(400, "bad_request");

  // base64 is ~4/3 of the raw size; cap before touching the provider.
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > AI_EXTRACT_MAX_BYTES) return fail(413, "too_large");

  const apiKey = getApiKey();
  if (!apiKey) return fail(503, "not_configured");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    AI_MODEL,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ inlineData: { mimeType, data } }, { text: PROMPT }] }],
        generationConfig: { temperature: 0, maxOutputTokens: AI_EXTRACT_MAX_OUTPUT_TOKENS },
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch (error) {
    console.error("[ai-extract] fetch failed", String(error));
    return fail(502, "upstream");
  }

  const raw = await upstream.text();

  if (!upstream.ok) {
    let detail = "";
    try {
      detail = (JSON.parse(raw) as { error?: { message?: string } })?.error?.message ?? "";
    } catch {
      detail = raw.slice(0, 300);
    }
    console.error("[ai-extract] upstream rejected", upstream.status, detail.slice(0, 300));
    const code = upstream.status === 429 ? "rate_limited" : upstream.status >= 500 ? "upstream" : "invalid_key";
    return fail(502, code, detail.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]").slice(0, 300) || undefined);
  }

  let reply: {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  try {
    reply = JSON.parse(raw);
  } catch {
    return fail(502, "upstream");
  }

  if (reply.promptFeedback?.blockReason) return fail(422, "blocked");

  const text = (reply.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part?.text ?? "")
    .join("")
    .trim();

  if (!text) return fail(502, "empty_reply");

  const payload = readPayload(text);
  if (!payload.text.trim()) return fail(422, "no_text");

  return Response.json({
    provider: AI_PROVIDER,
    model: AI_MODEL,
    text: payload.text,
    pagesRead: payload.pagesRead ?? null,
    totalPages: payload.totalPages ?? null,
  });
}
