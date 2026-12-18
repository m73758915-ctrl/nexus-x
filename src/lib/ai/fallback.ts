import { AI_ENV_VAR, AI_MODEL, isAiConfigured } from "@/lib/ai/config";
import { openRouterChatModels } from "@/lib/ai/models";

/** Text-only alternatives. Uploads remain on the primary extraction route. */
export type TextMessage = { role: "system" | "user" | "assistant"; content: string };
export type Provider = "openrouter" | "groq" | "cloudflare" | "sambanova" | "zai" | "malibu" | "inferway" | "oneai";
/**
 * Keys the visitor typed into the page and the browser keeps. They are used
 * only when the deployment has no key for that provider: an environment key
 * always wins, and nothing here is ever stored on the server or logged.
 */
export type ClientKeys = Partial<Record<Provider | "gemini", string>>;
/** Providers a visitor key may be sent for. Anything else is dropped. */
export const CLIENT_KEY_IDS = ["openrouter", "groq", "cloudflare", "gemini", "sambanova", "zai", "malibu", "inferway", "oneai"] as const;

/**
 * Keys the visitor typed into the page, cleaned before use: known ids only, a
 * plain token, at most 200 characters. They are used for one request and never
 * stored, logged or echoed back.
 */
export function clientKeysFrom(raw: unknown): ClientKeys {
  if (!raw || typeof raw !== "object") return {};
  const out: ClientKeys = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!CLIENT_KEY_IDS.includes(id as (typeof CLIENT_KEY_IDS)[number])) continue;
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 200 || /\s/.test(trimmed)) continue;
    out[id as keyof ClientKeys] = trimmed;
  }
  return out;
}
type Alternative = { id: Provider; url: string; key: string; model: string; timeoutMs: number };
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

/**
 * Third-party "free token" routers. Every one of them is an OpenAI-compatible
 * endpoint (base URL + `/chat/completions` + `Authorization: Bearer`), so they
 * need nothing but a key and a model name.
 *
 * They sit at the END of the chain, after every trusted provider, for two
 * reasons: their free tiers change or disappear without notice, and they are
 * slower to answer. A dead one must never delay a reply that OpenRouter, Groq,
 * Cloudflare or Gemini could still give, so they are only tried once all of
 * those have failed, and each attempt gets a shorter clock (`timeoutMs`).
 */
const THIRD_PARTY: ReadonlySet<Provider> = new Set<Provider>(["malibu", "inferway", "oneai"]);
/**
 * Free-plan providers, tried after Gemini and before the tail. Neither needs a
 * payment method: SambaNova's free tier is what an account without one gets,
 * and Z.AI prices the GLM Flash models at zero. A 402 from any provider is a
 * quota refusal, not a stop.
 */
const FREE_EXTRA: ReadonlySet<Provider> = new Set<Provider>(["sambanova", "zai"]);
/** Total wall clock the free-extra tier may spend. */
export const FREE_EXTRA_BUDGET_MS = 12_000;

/**
 * The three third-party routers ship hidden and switched off: their free lanes
 * are limited or need a paid plan, and the panel should list the trusted four.
 * The code stays in place, so one environment variable brings all three back:
 * NEXUS_ENABLE_THIRD_PARTY_PROVIDERS=1.
 */
export const THIRD_PARTY_FLAG = "NEXUS_ENABLE_THIRD_PARTY_PROVIDERS";
export function thirdPartyEnabled() { return process.env[THIRD_PARTY_FLAG] === "1"; }

/**
 * A provider that just refused us is not asked again on the next request.
 * Without this, a provider whose free quota is spent costs every visitor the
 * full timeout before the chain reaches one that still answers, and the page
 * looks stuck. Per server instance only; it is a speed limit, not a state store.
 */
const cooldownUntil = new Map<Provider, number>();
const COOLDOWN_QUOTA_MS = 10 * 60_000;
const COOLDOWN_KEY_MS = 30 * 60_000;
const COOLDOWN_TRANSIENT_MS = 60_000;

function cooling(id: Provider): boolean {
  const until = cooldownUntil.get(id);
  if (!until) return false;
  if (until > Date.now()) return true;
  cooldownUntil.delete(id);
  return false;
}

function cool(id: Provider, ms: number) {
  cooldownUntil.set(id, Date.now() + ms);
}

/** Test hook: forget every cooldown. */
export function resetProviderCooldowns() {
  cooldownUntil.clear();
}

/** One line per provider the chain passed on, for the error the visitor sees. */
export type ProviderAttempt = { provider: ProviderId; reason: string };

/** How long one trusted provider gets before the chain moves on. */
const DEFAULT_TIMEOUT_MS = 8500;
/** Shorter clock for the third-party tail: cheap to skip, painful to wait for. */
const THIRD_PARTY_TIMEOUT_MS = 5000;
/** Total wall clock the third-party tail may spend, across all of its providers. */
export const THIRD_PARTY_BUDGET_MS = 12_000;

type ProviderSpec = {
  id: Provider;
  /** Empty when the URL is built from an account ID (Cloudflare). */
  url: string;
  keyVar: string;
  modelVar: string;
  /** Used when an operator sets the key but leaves the model empty. */
  defaultModel?: string;
  timeoutMs?: number;
};

const alternatives: readonly ProviderSpec[] = [
  { id: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", keyVar: "OPENROUTER_API_KEY", modelVar: "OPENROUTER_MODEL" },
  { id: "groq", url: "https://api.groq.com/openai/v1/chat/completions", keyVar: "GROQ_API_KEY", modelVar: "GROQ_MODEL" },
  { id: "cloudflare", url: "", keyVar: "CLOUDFLARE_API_KEY", modelVar: "CLOUDFLARE_MODEL", defaultModel: CLOUDFLARE_DEFAULT_MODEL },
  { id: "sambanova", url: "https://api.sambanova.ai/v1/chat/completions", keyVar: "SAMBANOVA_API_KEY", modelVar: "SAMBANOVA_MODEL", defaultModel: "gpt-oss-120b", timeoutMs: THIRD_PARTY_TIMEOUT_MS },
  { id: "zai", url: "https://api.z.ai/api/paas/v4/chat/completions", keyVar: "ZAI_API_KEY", modelVar: "ZAI_MODEL", defaultModel: "glm-4.7-flash", timeoutMs: 8_000 },
  { id: "malibu", url: "https://api.malibu.tech/v1/chat/completions", keyVar: "MALIBU_API_KEY", modelVar: "MALIBU_MODEL", defaultModel: "deepseek-v4.1-flash", timeoutMs: THIRD_PARTY_TIMEOUT_MS },
  { id: "inferway", url: "https://api.inferway.ai/v1/chat/completions", keyVar: "INFERWAY_API_KEY", modelVar: "INFERWAY_MODEL", defaultModel: "qwen/qwen4-35b-a3b-uncensored", timeoutMs: THIRD_PARTY_TIMEOUT_MS },
  { id: "oneai", url: "https://api.oneaiapikey.com/v1/chat/completions", keyVar: "ONEAI_API_KEY", modelVar: "ONEAI_MODEL", defaultModel: "deepseek-v4.1-flash-1214:free", timeoutMs: THIRD_PARTY_TIMEOUT_MS },
];

function cloudflareUrl(account: string) {
  return `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`;
}

function configured(clientKeys?: ClientKeys): Alternative[] {
  if (process.env.NEXUS_ENABLE_AI_FALLBACKS !== "1") return [];
  return alternatives.flatMap((item): Alternative[] => {
    if (THIRD_PARTY.has(item.id) && !thirdPartyEnabled()) return [];
    // An environment key always wins; the visitor's own key is the fallback.
    const key = process.env[item.keyVar]?.trim() || clientKeys?.[item.id]?.trim();
    if (!key) return [];
    const timeoutMs = item.timeoutMs ?? DEFAULT_TIMEOUT_MS;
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
        timeoutMs,
      }];
    }
    const model = process.env[item.modelVar]?.trim() || item.defaultModel;
    if (!model) return [];
    if (item.id === "openrouter" && model !== "openrouter/free" && !model.endsWith(":free")) return [];
    return [{ id: item.id, url: item.url, key, model, timeoutMs }];
  });
}

/** True when at least one trusted provider is ready (env or visitor key). */
export function hasTextFallbacks(clientKeys?: ClientKeys) {
  return configured(clientKeys).some((p) => !THIRD_PARTY.has(p.id) && !FREE_EXTRA.has(p.id));
}
/** True when at least one free-plan provider (SambaNova / Z.AI) is ready. */
export function hasFreeExtras(clientKeys?: ClientKeys) { return configured(clientKeys).some((p) => FREE_EXTRA.has(p.id)); }
/** True when at least one third-party router is ready. */
export function hasThirdPartyFallbacks(clientKeys?: ClientKeys) { return configured(clientKeys).some((p) => THIRD_PARTY.has(p.id)); }
export function hasOpenRouter(clientKeys?: ClientKeys) { return configured(clientKeys).some((p) => p.id === "openrouter"); }
export function groqModel(clientKeys?: ClientKeys) { return configured(clientKeys).find((p) => p.id === "groq")?.model; }
export function cloudflareModel(clientKeys?: ClientKeys) { return configured(clientKeys).find((p) => p.id === "cloudflare")?.model; }
export function openRouterChoice(id: string) {
  return openRouterChatModels.find((model) => model.id === id);
}

/**
 * Where a request to one provider would go, and with which key: an environment
 * key wins, the visitor's own key is the fallback. Null means this deployment
 * could not call it even with the visitor's key.
 */
export function providerTarget(id: ProviderId, clientKeys?: ClientKeys): { url: string; key: string; model: string } | null {
  if (id === "gemini") return null; // Gemini has its own request shape; probed separately.
  if (process.env.NEXUS_ENABLE_AI_FALLBACKS !== "1") return null;
  const item = alternatives.find((entry) => entry.id === id);
  if (!item) return null;
  if (THIRD_PARTY.has(item.id) && !thirdPartyEnabled()) return null;
  const key = process.env[item.keyVar]?.trim() || clientKeys?.[id]?.trim();
  if (!key) return null;
  let url = item.url;
  if (id === "cloudflare") {
    const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    if (!account) return null;
    url = cloudflareUrl(account);
  }
  const model = process.env[item.modelVar]?.trim() || item.defaultModel || "";
  if (!model) return null;
  return { url, key, model };
}

export function canTryFallback(code: string) {
  return ["not_configured", "upstream", "provider_quota", "invalid_key", "model_missing", "empty_reply"].includes(code);
}

export type ProviderId = "openrouter" | "groq" | "cloudflare" | "gemini" | "sambanova" | "zai" | "malibu" | "inferway" | "oneai";

/** One row of the chain the Auto route walks, ready for the UI. */
export interface ProviderStatus {
  id: ProviderId;
  name: string;
  /** True when this deployment can actually call it right now. */
  ready: boolean;
  model: string | null;
  keyVar: string;
  /**
   * True when a visitor's own key is enough on its own. Cloudflare also needs
   * the account id, which only the deployment has, so it is false without one.
   */
  keyOnly: boolean;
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
  const malibu = pick("malibu");
  const inferway = pick("inferway");
  const oneai = pick("oneai");
  const sambanova = pick("sambanova");
  const zai = pick("zai");
  const trusted: ProviderStatus[] = [
    { id: "openrouter", name: "OpenRouter", ready: Boolean(openrouter), model: openrouter?.model ?? null, keyVar: "OPENROUTER_API_KEY", keyOnly: true },
    { id: "groq", name: "Groq", ready: Boolean(groq), model: groq?.model ?? null, keyVar: "GROQ_API_KEY", keyOnly: true },
    { id: "cloudflare", name: "Cloudflare Workers AI", ready: Boolean(cloudflare), model: cloudflare?.model ?? null, keyVar: "CLOUDFLARE_API_KEY", keyOnly: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID?.trim()) },
    { id: "gemini", name: "Gemini", ready: isAiConfigured(), model: AI_MODEL, keyVar: AI_ENV_VAR, keyOnly: true },
    { id: "sambanova", name: "SambaNova", ready: Boolean(sambanova), model: sambanova?.model ?? null, keyVar: "SAMBANOVA_API_KEY", keyOnly: true },
    { id: "zai", name: "Z.AI GLM", ready: Boolean(zai), model: zai?.model ?? null, keyVar: "ZAI_API_KEY", keyOnly: true },
  ];
  if (!thirdPartyEnabled()) return trusted;
  // Last resort, in the order the tail is walked. Hidden unless the flag is on.
  return [
    ...trusted,
    { id: "malibu", name: "Malibu", ready: Boolean(malibu), model: malibu?.model ?? null, keyVar: "MALIBU_API_KEY", keyOnly: true },
    { id: "inferway", name: "Inferway", ready: Boolean(inferway), model: inferway?.model ?? null, keyVar: "INFERWAY_API_KEY", keyOnly: true },
    { id: "oneai", name: "One AI API Key", ready: Boolean(oneai), model: oneai?.model ?? null, keyVar: "ONEAI_API_KEY", keyOnly: true },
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

/**
 * `selection`: one provider id, `"all"` for every trusted provider in order, or
 * `"extras"` for the third-party tail only. `budgetMs` caps the whole walk.
 * `trace` collects one line per provider passed on, so the route can tell the
 * visitor which provider refused and why instead of a bare "unavailable".
 */
export async function tryTextFallback(
  messages: TextMessage[],
  maxTokens: number,
  signal: AbortSignal,
  accepts: (text: string) => boolean = (text) => Boolean(text.trim()),
  selection: Provider | "all" | "extras" | "free" = "all",
  modelOverride?: string,
  budgetMs = 27_000,
  trace?: ProviderAttempt[],
  clientKeys?: ClientKeys,
): Promise<FallbackResult> {
  const all = AbortSignal.any([signal, AbortSignal.timeout(budgetMs)]);
  const note = (provider: ProviderId, reason: string) => trace?.push({ provider, reason });
  const pool = configured(clientKeys).filter((p) =>
    selection === "all"
      ? !THIRD_PARTY.has(p.id) && !FREE_EXTRA.has(p.id)
      : selection === "extras"
        ? THIRD_PARTY.has(p.id)
        : selection === "free"
          ? FREE_EXTRA.has(p.id)
          : selection === p.id,
  );
  for (const p of pool) {
    if (all.aborted) break;
    if (cooling(p.id)) {
      note(p.id, "cooling");
      continue;
    }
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
        signal: AbortSignal.any([all, AbortSignal.timeout(p.timeoutMs)]),
      });
      if (!response.ok) {
        if (p.id === "cloudflare") {
          // 429 is the spent daily allocation or no capacity, 403 is a model that
          // needs the paid plan, 400 is a wrong model name. None of them is a
          // content refusal, so the chain continues instead of stopping.
          console.info("[ai-fallback] provider not available", p.id, response.status, await cloudflareErrorCode(response));
          note(p.id, response.status === 429 ? "quota" : "unavailable");
          cool(p.id, response.status === 429 ? COOLDOWN_QUOTA_MS : COOLDOWN_TRANSIENT_MS);
          continue;
        }
        if (response.status === 400 || response.status === 422) {
          // A filter/policy rejection must not be rerouted to dodge it.
          note(p.id, "blocked");
          return { kind: "blocked" };
        }
        void response.body?.cancel().catch(() => {});
        console.info("[ai-fallback] provider not available", p.id, response.status);
        if (response.status === 429) {
          note(p.id, "quota");
          cool(p.id, COOLDOWN_QUOTA_MS);
        } else if (response.status === 401 || response.status === 403) {
          note(p.id, "invalid_key");
          cool(p.id, COOLDOWN_KEY_MS);
        } else if (response.status === 402) {
          // Payment required: this account has no API allowance left. It is a
          // quota refusal like a 429, so it cools down and the chain moves on.
          note(p.id, "quota");
          cool(p.id, COOLDOWN_QUOTA_MS);
        } else if (response.status === 404) {
          note(p.id, "model_missing");
          cool(p.id, COOLDOWN_TRANSIENT_MS);
        } else {
          note(p.id, "unavailable");
          cool(p.id, COOLDOWN_TRANSIENT_MS);
        }
        continue;
      }
      const data = await response.json() as { choices?: { finish_reason?: string; message?: { content?: unknown; refusal?: string } }[] };
      const choice = data.choices?.[0];
      if (choice?.finish_reason === "content_filter" || choice?.message?.refusal) {
        note(p.id, "blocked");
        return { kind: "blocked" };
      }
      const text = typeof choice?.message?.content === "string" ? choice.message.content.trim() : "";
      if (text && accepts(text)) {
        cooldownUntil.delete(p.id);
        return { kind: "ok", text, provider: p.id, model: p.id === "openrouter" && modelOverride ? modelOverride : p.model };
      }
      note(p.id, "empty");
    } catch {
      console.info("[ai-fallback] provider did not respond", p.id);
      note(p.id, all.aborted ? "budget" : "timeout");
      cool(p.id, COOLDOWN_TRANSIENT_MS);
    }
  }
  return { kind: "unavailable" };
}
