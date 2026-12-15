import { AI_ENV_VAR, AI_MODEL, isAiConfigured } from "@/lib/ai/config";
import { openRouterChatModels } from "@/lib/ai/models";

/** Text-only alternatives. Uploads remain on the primary extraction route. */
export type TextMessage = { role: "system" | "user" | "assistant"; content: string };
type Provider = "openrouter" | "groq" | "cloudflare";
type Alternative = { id: Provider; url: string; key: string; model: string };
export type FallbackResult = { kind: "ok"; text: string; provider: Provider; model: string } | { kind: "blocked" } | { kind: "unavailable" };

/**
 * Cloudflare Workers AI, free Workers plan only.
 *
 * The free allocation is 10,000 neurons per day, reset at 00:00 UTC. Once it is
 * gone Cloudflare answers with error 3036 (HTTP 429) and the request fails; on
 * the Workers Free plan there is no payment method to bill, so a busy day can
 * only cost the fallback, never money. Every non-2xx answer here is treated as
 * "this provider is unavailable" and the chain moves on to Gemini.
 */
export const CLOUDFLARE_DEFAULT_MODEL = "@cf/openai/gpt-oss-20b";
/** Account IDs are 32 hex characters; anything else is a misconfiguration, not a URL. */
const CLOUDFLARE_ACCOUNT_PATTERN = /^[a-f0-9]{32}$/i;

const alternatives = [
  { id: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", keyVar: "OPENROUTER_API_KEY", modelVar: "OPENROUTER_MODEL" },
  { id: "groq", url: "https://api.groq.com/openai/v1/chat/completions", keyVar: "GROQ_API_KEY", modelVar: "GROQ_MODEL" },
  { id: "cloudflare", url: "", keyVar: "CLOUDFLARE_API_KEY", modelVar: "CLOUDFLARE_MODEL" },
] as const;

function cloudflareUrl(account: string) {
  return `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`;
}

function configured(): Alternative[] {
  if (process.env.NEXUS_ENABLE_AI_FALLBACKS !== "1") return [];
  return alternatives.flatMap((item): Alternative[] => {
    const key = process.env[item.keyVar]?.trim();
    if (!key) return [];
    if (item.id === "cloudflare") {
      const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
      if (!CLOUDFLARE_ACCOUNT_PATTERN.test(account)) {
        if (account) console.warn("[ai-fallback] CLOUDFLARE_ACCOUNT_ID is not a 32-character account ID; Cloudflare skipped");
        return [];
      }
      return [{
        id: item.id,
        url: cloudflareUrl(account),
        key,
        model: process.env.CLOUDFLARE_MODEL?.trim() || CLOUDFLARE_DEFAULT_MODEL,
      }];
    }
    const model = process.env[item.modelVar]?.trim();
    if (!model) return [];
    if (item.id === "openrouter" && model !== "openrouter/free" && !model.endsWith(":free")) return [];
    return [{ id: item.id, url: item.url, key, model }];
  });
}

export function hasTextFallbacks() { return configured().length > 0; }
export function hasOpenRouter() { return configured().some((p) => p.id === "openrouter"); }
export function groqModel() { return configured().find((p) => p.id === "groq")?.model; }
export function cloudflareModel() { return configured().find((p) => p.id === "cloudflare")?.model; }
export function openRouterChoice(id: string) {
  return openRouterChatModels.find((model) => model.id === id);
}

export function canTryFallback(code: string) {
  return ["not_configured", "upstream", "provider_quota", "invalid_key", "model_missing", "empty_reply"].includes(code);
}

export type ProviderId = "openrouter" | "groq" | "cloudflare" | "gemini";

/** One row of the chain the Auto route walks, ready for the UI. */
export interface ProviderStatus {
  id: ProviderId;
  name: string;
  /** True when this deployment can actually call it right now. */
  ready: boolean;
  model: string | null;
  keyVar: string;
}

/**
 * The chain in the exact order `POST /api/ai/chat` tries it in Auto mode, with
 * what this server can reach today. Only `ready` crosses to the browser; the
 * keys stay here.
 */
export function providerChain(): ProviderStatus[] {
  const pool = configured();
  const pick = (id: ProviderId) => pool.find((p) => p.id === id);
  const openrouter = pick("openrouter");
  const groq = pick("groq");
  const cloudflare = pick("cloudflare");
  return [
    { id: "openrouter", name: "OpenRouter", ready: Boolean(openrouter), model: openrouter?.model ?? null, keyVar: "OPENROUTER_API_KEY" },
    { id: "groq", name: "Groq", ready: Boolean(groq), model: groq?.model ?? null, keyVar: "GROQ_API_KEY" },
    { id: "cloudflare", name: "Cloudflare Workers AI", ready: Boolean(cloudflare), model: cloudflare?.model ?? null, keyVar: "CLOUDFLARE_API_KEY" },
    { id: "gemini", name: "Gemini", ready: isAiConfigured(), model: AI_MODEL, keyVar: AI_ENV_VAR },
  ];
}

/** Cloudflare reports the machine reason in errors[].code; keep it for the server log. */
async function cloudflareErrorCode(response: Response): Promise<string> {
  try {
    const body = await response.clone().json() as { errors?: { code?: number | string }[] };
    const code = body.errors?.[0]?.code;
    return code === undefined ? "unknown" : String(code);
  } catch {
    return "unknown";
  }
}

/** Do not retry after a content-filter decision. Never pass an upload here. */
export async function tryTextFallback(
  messages: TextMessage[],
  maxTokens: number,
  signal: AbortSignal,
  accepts: (text: string) => boolean = (text) => Boolean(text.trim()),
  selection: Provider | "all" = "all",
  modelOverride?: string,
): Promise<FallbackResult> {
  const all = AbortSignal.any([signal, AbortSignal.timeout(27_000)]);
  const pool = configured().filter((p) => selection === "all" || selection === p.id);
  for (const p of pool) {
    if (all.aborted) break;
    try {
      const response = await fetch(p.url, {
        method: "POST",
        headers: { "Authorization": `Bearer ${p.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: p.id === "openrouter" && modelOverride ? modelOverride : p.model,
          messages,
          max_tokens: maxTokens,
          stream: false,
          ...(p.id === "openrouter" ? {
            provider: { data_collection: "deny", max_price: { prompt: 0, completion: 0, request: 0, image: 0 } },
          } : {}),
          // gpt-oss thinks before it answers and those tokens count against
          // max_tokens. Low effort keeps the answer from being cut off and keeps
          // the neuron cost down. Only this family is sent the field.
          ...(p.id === "cloudflare" && p.model.startsWith("@cf/openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        }),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.any([all, AbortSignal.timeout(8500)]),
      });
      if (!response.ok) {
        if (p.id === "cloudflare") {
          // 429 is the spent daily allocation or no capacity, 403 is a model that
          // needs the paid plan, 400 is a wrong model name. None of them is a
          // content refusal, so the chain continues instead of stopping.
          console.info("[ai-fallback] provider not available", p.id, response.status, await cloudflareErrorCode(response));
          continue;
        }
        if (response.status === 400 || response.status === 422) {
          // A filter/policy rejection must not be rerouted to dodge it.
          return { kind: "blocked" };
        }
        void response.body?.cancel().catch(() => {});
        console.info("[ai-fallback] provider not available", p.id, response.status);
        continue;
      }
      const data = await response.json() as { choices?: { finish_reason?: string; message?: { content?: unknown; refusal?: string } }[] };
      const choice = data.choices?.[0];
      if (choice?.finish_reason === "content_filter" || choice?.message?.refusal) return { kind: "blocked" };
      const text = typeof choice?.message?.content === "string" ? choice.message.content.trim() : "";
      if (text && accepts(text)) return { kind: "ok", text, provider: p.id, model: p.id === "openrouter" && modelOverride ? modelOverride : p.model };
    } catch {
      console.info("[ai-fallback] provider did not respond", p.id);
    }
  }
  return { kind: "unavailable" };
}
