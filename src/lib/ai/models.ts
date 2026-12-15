/** OpenRouter catalogue entries with live, zero-price text endpoints. */
export const openRouterChatModels = [
  { id: "nvidia/nemotron-3.5-lightning:free", label: "NVIDIA Nemotron 3.5 Lightning" },
  { id: "recursive/flint-v1.1:free", label: "Recursive Flint 1.1" },
] as const;

export type ChatModel = { id: string; label: string; provider: "gemini" | "openrouter" | "groq" };
