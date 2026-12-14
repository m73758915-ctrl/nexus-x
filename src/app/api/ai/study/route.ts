import { NextRequest } from "next/server";
import { AI_MAX_OUTPUT_TOKENS, AI_MODEL, AI_PROVIDER, getApiKey } from "@/lib/ai/config";
import { checkRateLimit, clientIp, isAllowedOrigin } from "@/lib/ai/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The pasted or extracted material. Same ceiling as one full chat turn. */
const MAX_CHARS = 12000;
const MIN_CHARS = 40;
const MAX_QUESTIONS = 8;

const PROMPT = [
  "أنت مساعد مذاكرة. اقرأ المادة التالية ولا تستخدم أي معلومة من خارجها.",
  "أعد أمرين:",
  "1) ملخصاً قصيراً من 3 إلى 5 أسطر يغطي أهم أفكار المادة.",
  "2) ستة أسئلة مراجعة قصيرة، لكل سؤال جواب مختصر مأخوذ من المادة نفسها.",
  "اكتب باللغة التي كُتبت بها المادة: عربي إذا كانت عربية، وإنجليزي إذا كانت إنجليزية.",
  "لا تخترع معلومات غير موجودة في المادة، ولا تضف شرحاً خارج الملخص والأسئلة.",
  'أعد JSON فقط بهذا الشكل: {"summary":"...","questions":[{"q":"...","a":"..."}]}',
].join("\n");

interface StudyBody {
  text?: unknown;
}

function fail(status: number, code: string, message?: string): Response {
  return Response.json(message ? { error: code, message } : { error: code }, { status });
}

interface StudyPayload {
  summary: string;
  questions: { q: string; a: string }[];
}

/** Pulls the first JSON object out of a reply that may be wrapped in prose or fences. */
function readPayload(raw: string): StudyPayload {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
        summary?: unknown;
        questions?: unknown;
      };
      const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : "";
      const questions = Array.isArray(parsed.questions)
        ? parsed.questions
            .map((row) => {
              const entry = row as { q?: unknown; a?: unknown };
              return {
                q: typeof entry.q === "string" ? entry.q.trim() : "",
                a: typeof entry.a === "string" ? entry.a.trim() : "",
              };
            })
            .filter((row) => row.q.length > 0)
            .slice(0, MAX_QUESTIONS)
        : [];
      return { summary, questions };
    } catch {
      /* fall through: nothing usable */
    }
  }

  return { summary: cleaned, questions: [] };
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
            ? "وصلت للحد اليومي المجاني للأسئلة والملخص. جرّب غداً."
            : "طلبات كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.",
      },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSeconds) } },
    );
  }

  let body: StudyBody;
  try {
    body = (await request.json()) as StudyBody;
  } catch {
    return fail(400, "bad_request");
  }

  const material = typeof body.text === "string" ? body.text.trim() : "";
  if (material.length < MIN_CHARS) return fail(400, "too_short");
  if (material.length > MAX_CHARS) return fail(413, "too_long");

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
        contents: [{ role: "user", parts: [{ text: `${PROMPT}\n\n---\n${material}` }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: AI_MAX_OUTPUT_TOKENS },
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch (error) {
    console.error("[ai-study] fetch failed", String(error));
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
    console.error("[ai-study] upstream rejected", upstream.status, detail.slice(0, 300));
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
  if (!payload.summary && payload.questions.length === 0) return fail(422, "empty_reply");

  return Response.json({
    provider: AI_PROVIDER,
    model: AI_MODEL,
    summary: payload.summary,
    questions: payload.questions,
  });
}
