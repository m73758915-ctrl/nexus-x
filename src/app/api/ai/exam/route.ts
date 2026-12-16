import { NextRequest } from "next/server";
import { AI_MAX_OUTPUT_TOKENS, AI_MODEL, AI_PROVIDER, getApiKey } from "@/lib/ai/config";
import { isAllowedOrigin } from "@/lib/ai/guards";
import { aiVisitor } from "@/lib/ai/visitor";
import { canTryFallback, hasOpenRouter, hasTextFallbacks, tryTextFallback, type TextMessage } from "@/lib/ai/fallback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The material, same ceiling as one full chat turn. */
const MAX_CHARS = 12000;
const MIN_CHARS = 80;
const MIN_QUESTIONS = 4;
const MAX_QUESTIONS = 10;
const OPTION_COUNT = 4;

const PROMPT = [
  "أنت مصمّم امتحانات. اقرأ المادة التالية ولا تستخدم أي معلومة من خارجها.",
  "اكتب امتحاناً من ثمانية أسئلة اختيار من متعدد تقيس فهم المادة لا حفظ ألفاظها.",
  "لكل سؤال أربعة خيارات، واحد منها فقط صحيح، والثلاثة الباقية خاطئة لكنها معقولة وقريبة من الجواب.",
  "اجعل كل خيار سطراً قصيراً، ولا تكرر الخيار الصحيح بصيغة أخرى.",
  "أضف لكل سؤال حقلاً اسمه why فيه سطر واحد يشرح سبب الجواب الصحيح من المادة نفسها.",
  "وأضف حقلاً اسمه title فيه عنوان قصير للمادة، من ثلاث إلى ست كلمات.",
  "اكتب باللغة التي كُتبت بها المادة: عربي إذا كانت عربية، وإنجليزي إذا كانت إنجليزية.",
  "اكتب كل معادلة أو رمز رياضي بصيغة LaTeX بين علامتي دولار، مثل $W = Fd\\cos\\theta$، ولا تكتب الرياضة كنص عادي ولا داخل كتل كود.",
  "لا تخترع معلومات غير موجودة في المادة، ولا تضيف أي شرح خارج الأسئلة.",
  'أعد JSON فقط بهذا الشكل: {"title":"...","questions":[{"q":"...","options":["...","...","...","..."],"correct":0,"why":"..."}]}',
].join("\n");

interface ExamBody {
  text?: unknown;
}

interface ExamQuestion {
  q: string;
  options: string[];
  correct: number;
  why: string;
}

interface ExamPayload {
  title: string;
  questions: ExamQuestion[];
}

function fail(status: number, code: string, message?: string): Response {
  return Response.json(message ? { error: code, message } : { error: code }, { status });
}

function text(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

/** Keeps only questions that can actually be graded: one right answer of four. */
function readQuestion(value: unknown): ExamQuestion | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { q?: unknown; options?: unknown; correct?: unknown; why?: unknown };
  const q = text(row.q, 600);
  if (!q) return null;

  const options = Array.isArray(row.options)
    ? row.options.map((option) => text(option, 400)).filter((option) => option.length > 0)
    : [];
  if (options.length !== OPTION_COUNT) return null;

  const correct = typeof row.correct === "number" ? row.correct : Number(row.correct);
  if (!Number.isInteger(correct) || correct < 0 || correct >= OPTION_COUNT) return null;

  return { q, options, correct, why: text(row.why, 600) };
}

/** Pulls the first JSON object out of a reply that may be wrapped in prose or fences. */
function readPayload(raw: string): ExamPayload {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return { title: "", questions: [] };

  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as { title?: unknown; questions?: unknown };
    const questions = Array.isArray(parsed.questions)
      ? parsed.questions
          .map(readQuestion)
          .filter((question): question is ExamQuestion => question !== null)
          .slice(0, MAX_QUESTIONS)
      : [];
    return { title: text(parsed.title, 120), questions };
  } catch {
    return { title: "", questions: [] };
  }
}


const DEMO = {
  title: "قوانين نيوتن والحركة",
  questions: [
    { q: "ما مقدار تسارع جسم كتلته $2\\,\\text{kg}$ تؤثر عليه قوة محصلة $F = 10\\,\\text{N}$؟", options: ["$5\\,\\text{m/s}^2$", "$20\\,\\text{m/s}^2$", "$0.2\\,\\text{m/s}^2$", "$12\\,\\text{m/s}^2$"], correct: 0, why: "من القانون الثاني: $a = \\frac{F}{m} = \\frac{10}{2} = 5$." },
    { q: "قانون نيوتن الأول ينص على أن الجسم الساكن يبقى ساكناً ما لم تؤثر فيه قوة محصلة.", options: ["صحيح", "خطأ، الجسم يتحرك دائماً", "صحيح فقط في الفراغ", "خطأ، القانون يخص الكتلة"], correct: 0, why: "القصور الذاتي: بلا قوة محصلة لا يتغير وصف الحركة." },
    { q: "وحدة قياس القوة في النظام الدولي هي:", options: ["النيوتن", "الجول", "الواط", "الباسكال"], correct: 0, why: "$1\\,\\text{N} = 1\\,\\text{kg}\\cdot\\text{m/s}^2$." },
    { q: "إذا تضاعفت القوة المؤثرة على جسم ثابت الكتلة، فإن تسارعه:", options: ["يتضاعف", "ينصف", "يبقى ثابتاً", "يصبح صفراً"], correct: 0, why: "$a = \\frac{F}{m}$، فالتسارع يتناسب طردياً مع القوة." },
    { q: "قوة الفعل ورد الفعل تكونان:", options: ["متساويتين في المقدار ومتعاكستين في الاتجاه", "متساويتين في الاتجاه", "مختلفتين في المقدار دائماً", "تؤثران في الجسم نفسه"], correct: 0, why: "القانون الثالث: لكل فعل رد فعل مساوٍ له في المقدار ومعاكس له في الاتجاه، على جسمين مختلفين." },
    { q: "الكتلة $m$ في القانون $F = ma$ تقاس بوحدة:", options: ["الكيلوغرام", "النيوتن", "المتر", "الثانية"], correct: 0, why: "الكتلة كمية أساسية وحدتها الكيلوغرام." },
    { q: "جسم يتحرك بسرعة ثابتة على خط مستقيم، القوة المحصلة عليه:", options: ["صفر", "تساوي وزنه", "تساوي كتلته", "مزدوجة السرعة"], correct: 0, why: "السرعة الثابتة تعني تسارعاً صفراً، ومن $F = ma$ تكون القوة المحصلة صفراً." },
    { q: "الاحتكاك قوة تعارض الحركة، لذلك اتجاهها:", options: ["معاكس لاتجاه الحركة", "بنفس اتجاه الحركة", "عمودي على الحركة", "لا اتجاه لها"], correct: 0, why: "الاحتكاك يعمل ضد الانزلاق بين السطحين." },
  ],
};

export async function POST(request: NextRequest) {
  if (process.env.NEXUS_EXAM_DEMO === "1") return Response.json({ provider: "demo", model: "demo", ...DEMO });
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
            ? "وصلت للحد اليومي المجاني للامتحانات. جرّب غداً."
            : "طلبات كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.",
      },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSeconds) } },
    );
  }

  let body: ExamBody;
  try {
    body = (await request.json()) as ExamBody;
  } catch {
    return fail(400, "bad_request");
  }

  const material = typeof body.text === "string" ? body.text.trim() : "";
  if (material.length < MIN_CHARS) return fail(400, "too_short");
  if (material.length > MAX_CHARS) return fail(413, "too_long");

  const messages: TextMessage[] = [{ role: "system", content: PROMPT }, { role: "user", content: material }];
  const accepts = (reply: string) => readPayload(reply).questions.length >= MIN_QUESTIONS;

  // Gemini is the engine that writes the exam, the same route the AI page uses.
  // The other providers are only a net for when Gemini itself cannot answer.
  const fallback = hasTextFallbacks();
  let primary: Response;
  try {
    primary = await fromGemini(material, request.signal, fallback);
  } catch {
    primary = fail(502, "upstream");
  }
  if (primary.ok || !fallback) return primary;
  const reason = (await primary.clone().json().catch(() => ({ error: "upstream" })) as { error?: string }).error ?? "upstream";
  if (!canTryFallback(reason)) return primary;

  if (hasOpenRouter()) {
    const result = await tryTextFallback(messages, 4000, request.signal, accepts, "openrouter");
    if (result.kind === "ok") return Response.json({ provider: result.provider, model: result.model, ...readPayload(result.text) });
    if (result.kind === "blocked") return fail(422, "blocked");
  }
  const groq = await tryTextFallback(messages, 4000, request.signal, accepts, "groq");
  if (groq.kind === "ok") return Response.json({ provider: groq.provider, model: groq.model, ...readPayload(groq.text) });
  if (groq.kind === "blocked") return fail(422, "blocked");
  const workers = await tryTextFallback(messages, 4000, request.signal, accepts, "cloudflare");
  if (workers.kind === "ok") return Response.json({ provider: workers.provider, model: workers.model, ...readPayload(workers.text) });
  if (workers.kind === "blocked") return fail(422, "blocked");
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
        generationConfig: { temperature: 0.4, maxOutputTokens: AI_MAX_OUTPUT_TOKENS },
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(fastFail ? 16_000 : 55_000)]),
    });
  } catch (error) {
    console.error("[ai-exam] fetch failed", String(error));
    return fail(502, "upstream");
  }

  const raw = await upstream.text();

  if (!upstream.ok) {
    console.info("[ai-exam] upstream rejected", upstream.status);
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

  const replyText = (reply.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part?.text ?? "")
    .join("")
    .trim();

  if (!replyText) return fail(502, "empty_reply");

  const payload = readPayload(replyText);
  if (payload.questions.length < MIN_QUESTIONS) return fail(502, "empty_reply");

  return Response.json({
    provider: AI_PROVIDER,
    model: AI_MODEL,
    title: payload.title,
    questions: payload.questions,
  });
}
