import { NextRequest } from "next/server";
import { AI_MAX_OUTPUT_TOKENS, AI_MODEL, AI_PROVIDER, getApiKey } from "@/lib/ai/config";
import { isAllowedOrigin } from "@/lib/ai/guards";
import { aiVisitor } from "@/lib/ai/visitor";
import { canTryFallback, hasOpenRouter, hasTextFallbacks, tryTextFallback, type TextMessage } from "@/lib/ai/fallback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The pasted or extracted material. Same ceiling as one full chat turn. */
const MAX_CHARS = 30000;
const MIN_CHARS = 40;
const MAX_QUESTIONS = 8;

const PROMPT = [
  "أنت مساعد مذاكرة جامعية. اقرأ المادة التالية ولا تستخدم أي معلومة من خارجها.",
  "تجاهل تماماً كل ما هو إداري أو هامشي: أسماء المحاضرين أو المعيدين أو الطلاب، رموز المساق، التواريخ، أرقام الصفحات، ساعات المكتب، توزيع الدرجات، الترويسات والتذييلات، واسم الملف.",
  "أعد أمرين:",
  "1) ملخصاً من 4 إلى 6 أسطر يغطي أهم أفكار المادة لا عناوينها.",
  "2) ستة أسئلة مراجعة، لكل سؤال جواب كامل من جملتين إلى ثلاث جمل يشرح الفكرة بالمادة نفسها، لا كلمة أو كلمتين.",
  "اجعل كل جواب صالحاً لبطاقة مراجعة: جملة تامة تُفهم وحدها، فيها السبب أو الخطوة لا النتيجة فقط.",
  "اكتب باللغة التي كُتبت بها المادة: عربي إذا كانت عربية، وإنجليزي إذا كانت إنجليزية.",
  "اكتب كل معادلة بصيغة LaTeX بين علامتي دولار مثل $f'(x) = 2x$، ولا تكتب الرياضة كنص عادي.",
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
            .filter((row) => row && typeof row === "object")
            .map((row) => {
              const entry = row as { q?: unknown; a?: unknown };
              return {
                q: typeof entry.q === "string" ? entry.q.trim() : "",
                a: typeof entry.a === "string" ? entry.a.trim() : "",
              };
            })
            .filter((row) => row.q.length > 0 && row.a.length > 0)
            .slice(0, MAX_QUESTIONS)
        : [];
      return { summary, questions };
    } catch {
      /* fall through: nothing usable */
    }
  }

  return { summary: "", questions: [] };
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) return fail(403, "forbidden");
  const visitor = aiVisitor(request);
  return visitor.attach(await handle(request, visitor));
}

async function handle(request: NextRequest, visitor: ReturnType<typeof aiVisitor>) {
  const verdict = visitor.limit();
  if (!verdict.allowed) {
    return Response.json(
      {
        error: verdict.limit === "day" ? "daily_limit" : "rate_limited",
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

  const messages: TextMessage[] = [{ role: "system", content: PROMPT }, { role: "user", content: material }];
  const accepts = (text: string) => {
    const lesson = readPayload(text);
    return Boolean(lesson.summary && lesson.questions.length);
  };
  if (hasOpenRouter()) {
    const result = await tryTextFallback(messages, 2500, request.signal, accepts, "openrouter");
    if (result.kind === "ok") return Response.json({ provider: result.provider, model: result.model, ...readPayload(result.text) });
    if (result.kind === "blocked") return fail(422, "blocked");
  }
  const next = await tryTextFallback(messages, 2500, request.signal, accepts, "groq");
  if (next.kind === "ok") return Response.json({ provider: next.provider, model: next.model, ...readPayload(next.text) });
  if (next.kind === "blocked") return fail(422, "blocked");
  const workers = await tryTextFallback(messages, 2500, request.signal, accepts, "cloudflare");
  if (workers.kind === "ok") return Response.json({ provider: workers.provider, model: workers.model, ...readPayload(workers.text) });
  if (workers.kind === "blocked") return fail(422, "blocked");
  const fallback = hasTextFallbacks();
  let primary: Response;
  try { primary = await fromGemini(material, request.signal, fallback); }
  catch { primary = fail(502, "upstream"); }
  if (primary.ok || !fallback) return primary;
  const reason = (await primary.clone().json() as { error: string }).error;
  if (!canTryFallback(reason)) return primary;
  return fail(503, "all_ai_unavailable");
}

async function fromGemini(material: string, signal: AbortSignal, fastFail: boolean) {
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
      signal: AbortSignal.any([signal, AbortSignal.timeout(fastFail ? 16_000 : 55_000)]),
    });
  } catch (error) {
    console.error("[ai-study] fetch failed", String(error));
    return fail(502, "upstream");
  }

  const raw = await upstream.text();

  if (!upstream.ok) {
    console.info("[ai-study] upstream rejected", upstream.status);
    const code = upstream.status === 429 ? "provider_quota" : upstream.status >= 500 ? "upstream" : "invalid_key";
    return fail(upstream.status === 429 ? 503 : 502, code);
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
  if (!payload.summary || payload.questions.length === 0) return fail(502, "empty_reply");

  return Response.json({
    provider: AI_PROVIDER,
    model: AI_MODEL,
    summary: payload.summary,
    questions: payload.questions,
  });
}
