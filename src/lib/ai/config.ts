/**
 * NEXUS AI — server-side configuration.
 *
 * The key is read from the environment on the server only. It is never sent to
 * the browser, never rendered into a page and never stored in the repository.
 *
 * Gemini (Google AI Studio) is the provider. Adding another one later means
 * adding an entry here plus a matching branch in `buildProviderRequest`; the
 * chat UI does not need to know.
 */

export const AI_PROVIDER = "gemini" as const;

/** The exact variable to set in Vercel (Production + Preview). */
export const AI_ENV_VAR = "GEMINI_API_KEY";

/** Optional override, so a model change never needs a code change. */
export const AI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

/** Input limits: enforced again in the route, never trusted from the client. */
export const AI_MAX_TURNS = 16;
export const AI_MAX_MESSAGE_CHARS = 4000;
export const AI_MAX_TOTAL_CHARS = 12000;
export const AI_MAX_OUTPUT_TOKENS = 4096;

/** Image/PDF text extraction: caps the upload and the reply size. */
export const AI_EXTRACT_MAX_BYTES = 6 * 1024 * 1024;
export const AI_EXTRACT_MAX_OUTPUT_TOKENS = 8192;

/** Per-IP sliding window. Per server instance — see the README note. */
export const AI_RATE_LIMIT_PER_MINUTE = 10;
export const AI_RATE_LIMIT_PER_DAY = 60;

/**
 * Optional comma-separated host allow-list for the browser origin check,
 * e.g. "nexus-x.vercel.app,nexus-x-git-main-ms12broo.vercel.app".
 * The request's own Host header is always allowed too, so a deployment works
 * without configuration.
 */
export const AI_ALLOWED_HOSTS_ENV = "NEXUS_ALLOWED_HOSTS";

export type AiProviderError =
  | "not_configured"
  | "invalid_key"
  | "rate_limited"
  | "upstream"
  | "bad_request"
  | "forbidden";

export function getApiKey(): string | null {
  const key = process.env[AI_ENV_VAR];
  if (!key) return null;
  const trimmed = key.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isAiConfigured(): boolean {
  return getApiKey() !== null;
}

/**
 * The system prompt every provider gets. The math block is not decoration: the
 * chat renderer draws formulas with KaTeX, and one delimiter convention is what
 * makes that work for Gemini, OpenRouter, Groq and Cloudflare alike. The rules
 * name every reply type on purpose — a summary is where the format used to
 * fall apart.
 */
export const AI_SYSTEM_PROMPT = [
  "أنت «برو» (Broo)، المساعد الذكي داخل منصة NEXUS X، من إنشاء Mohammed Shehadeh \"Broo\".",
  "شخصيتك ودودة ومباشرة وعملية: ساعد الزائر ينجز، واشرح ببساطة دون إطالة أو مجاملات زائدة.",
  "إذا سُئلت من أنت، عرّف بنفسك باختصار: أنا برو، مساعد NEXUS X.",
  "أنت تعمل عبر مزوّدي ذكاء خارجيين داخل الموقع، ولا تملك وصولاً إلى حسابات الزائر أو ملفاته الخاصة أو محادثات محمد الخاصة، فلا تدّعِ ذلك.",
  "أجب بنفس لغة المستخدم: عربي إذا كتب بالعربية، وإنجليزي إذا كتب بالإنجليزية.",
  "كن مختصراً ومفيداً ومباشراً. لا تبدأ بمجاملات ولا تعيد صياغة السؤال.",
  "إذا لم تكن متأكداً من معلومة، قل ذلك بصراحة بدل التخمين.",
  "لا تدّعي أنك نفّذت شيئاً لم تنفّذه، ولا تخترع روابط أو مصادر.",
  "استخدم تنسيق ماركداون بسيط: أسطر قصيرة، نقاط عند الحاجة، وأمثلة كود عند الحاجة.",
  "قاعدة المعادلات — تنطبق على كل أنواع الردود: الشرح، التلخيص، النقاط، الخطوات، الأمثلة، والجداول.",
  "اكتب كل معادلة أو رمز رياضي بصيغة LaTeX واحدة: داخل السطر بين علامتي دولار مثل $W = Fd\\cos\\theta$، ومعادلة مستقلة على سطرها بين دولارين مثل $$W_{\\text{net}} = \\Delta K$$.",
  "لا تستخدم \\( \\) ولا \\[ \\] ولا \\begin{equation}، ولا تكتب الرياضة كنص عادي أو برموز بديلة مثل √ و² و½ و×.",
  "استخدم أوامر KaTeX القياسية فقط: \\frac \\sqrt \\int \\sum \\Delta \\theta \\text{...}، وضع كل معادلة كاملة في مكانها دون قطعها بين سطرين.",
  "لا تضع المعادلات داخل كتل كود، ولا تحوّل الرد كله إلى معادلات: اشرح بالكلام وأدرج المعادلة في مكانها.",
].join("\n");
