import { openRouterChatModels } from "@/lib/ai/models";

/** Text-only alternatives. Uploads remain on the primary extraction route. */
export type TextMessage = { role: "system" | "user" | "assistant"; content: string };
type Provider = "openrouter" | "groq" | "cerebras";
type Alternative = { id: Provider; url: string; key: string; model: string };
export type FallbackResult = { kind: "ok"; text: string; provider: Provider; model: string } | { kind: "blocked" } | { kind: "unavailable" };

const alternatives = [
  { id: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", keyVar: "OPENROUTER_API_KEY", modelVar: "OPENROUTER_MODEL" },
  { id: "groq", url: "https://api.groq.com/openai/v1/chat/completions", keyVar: "GROQ_API_KEY", modelVar: "GROQ_MODEL" },
  { id: "cerebras", url: "https://api.cerebras.ai/v1/chat/completions", keyVar: "CEREBRAS_API_KEY", modelVar: "CEREBRAS_MODEL" },
] as const;

function configured(): Alternative[] {
  if (process.env.NEXUS_ENABLE_AI_FALLBACKS !== "1") return [];
  return alternatives.flatMap((item) => {
    const key = process.env[item.keyVar]?.trim();
    const model = process.env[item.modelVar]?.trim();
    if (!key || !model) return [];
    if (item.id === "openrouter" && model !== "openrouter/free" && !model.endsWith(":free")) return [];
    return [{ id: item.id, url: item.url, key, model }];
  });
}

export function hasTextFallbacks() { return configured().length > 0; }
export function hasOpenRouter() { return configured().some((p) => p.id === "openrouter"); }
export function groqModel() { return configured().find((p) => p.id === "groq")?.model; }
export function openRouterChoice(id: string) {
  return openRouterChatModels.find((model) => model.id === id);
}

export function canTryFallback(code: string) {
  return ["not_configured", "upstream", "provider_quota", "invalid_key", "model_missing", "empty_reply"].includes(code);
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
        }),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.any([all, AbortSignal.timeout(8500)]),
      });
      if (!response.ok) {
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
