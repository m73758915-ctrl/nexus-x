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
export const AI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

export const AI_MAX_INPUT_CHARS = 8000;
export const AI_MAX_TURNS = 20;

export type AiProviderError = "not_configured" | "invalid_key" | "rate_limited" | "upstream" | "bad_request";

export function getApiKey(): string | null {
  const key = process.env[AI_ENV_VAR];
  if (!key) return null;
  const trimmed = key.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isAiConfigured(): boolean {
  return getApiKey() !== null;
}

export const AI_SYSTEM_PROMPT = [
  "أنت NEXUS AI، المساعد الذكي داخل منصة NEXUS X.",
  "أجب بنفس لغة المستخدم: عربي إذا كتب بالعربية، وإنجليزي إذا كتب بالإنجليزية.",
  "كن مختصراً ومفيداً ومباشراً. لا تبدأ بمجاملات ولا تعيد صياغة السؤال.",
  "إذا لم تكن متأكداً من معلومة، قل ذلك بصراحة بدل التخمين.",
  "لا تدّعي أنك نفّذت شيئاً لم تنفّذه، ولا تخترع روابط أو مصادر.",
  "استخدم التنسيق البسيط: أسطر قصيرة، نقاط عند الحاجة، وأمثلة كود عند الحاجة.",
].join("\n");
