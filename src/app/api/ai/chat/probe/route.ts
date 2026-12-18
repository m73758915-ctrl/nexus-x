import { NextRequest } from "next/server";
import { AI_MODEL } from "@/lib/ai/config";
import { isAllowedOrigin } from "@/lib/ai/guards";
import { clientKeysFrom, providerChain, providerTarget, type ProviderId } from "@/lib/ai/fallback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * "Test this key" for one provider: the smallest request that proves the key
 * works, answered with a reason the page can show in Arabic. The key arrives in
 * the body, is used once, and is never logged or echoed back.
 */
type ProbeReason = "missing_key" | "invalid_key" | "quota" | "payment" | "model_missing" | "timeout" | "unavailable";

function reasonFor(status: number): ProbeReason {
  if (status === 401 || status === 403) return "invalid_key";
  if (status === 402) return "payment";
  if (status === 429) return "quota";
  if (status === 404) return "model_missing";
  return "unavailable";
}

function answer(ok: boolean, reason?: ProbeReason, status = 200) {
  return Response.json(ok ? { ok: true } : { ok: false, reason }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) return answer(false, "unavailable", 403);
  let payload: unknown;
  try {
    const body = await request.text();
    if (body.length > 4096) return answer(false, "unavailable", 413);
    payload = JSON.parse(body);
  } catch {
    return answer(false, "unavailable", 400);
  }
  const provider = (payload as { provider?: unknown } | null)?.provider;
  if (typeof provider !== "string" || !providerChain().some((row) => row.id === provider)) {
    return answer(false, "unavailable", 400);
  }
  const keys = clientKeysFrom((payload as { keys?: unknown } | null)?.keys);
  const id = provider as ProviderId;
  // Only the visitor's own key is probed: this must never spend the site's keys.
  const clientKey = keys[id]?.trim();
  if (!clientKey) return answer(false, "missing_key", 400);

  try {
    if (id === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(AI_MODEL)}:generateContent`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": clientKey },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "ping" }] }], generationConfig: { maxOutputTokens: 8 } }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12_000),
      });
      await response.body?.cancel().catch(() => {});
      return response.ok ? answer(true) : answer(false, reasonFor(response.status));
    }
    const target = providerTarget(id, { [id]: clientKey });
    if (!target) return answer(false, "missing_key", 400);
    const response = await fetch(target.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${clientKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: target.model, messages: [{ role: "user", content: "ping" }], max_tokens: 8, stream: false }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    await response.body?.cancel().catch(() => {});
    if (response.ok) return answer(true);
    console.info("[ai-probe] refused", id, response.status);
    return answer(false, reasonFor(response.status));
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return answer(false, name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable");
  }
}
