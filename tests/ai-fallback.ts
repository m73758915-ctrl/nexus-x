import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import * as chat from "../src/app/api/ai/chat/route";
import * as study from "../src/app/api/ai/study/route";
import * as probe from "../src/app/api/ai/chat/probe/route";
import { aiVisitor } from "../src/lib/ai/visitor";
import { resetProviderCooldowns } from "../src/lib/ai/fallback";

// Local mocked network only. Never uses or tests a real API credential.
async function main() {
  process.env.GEMINI_API_KEY = "mock";
  process.env.OPENROUTER_API_KEY = "mock";
  process.env.OPENROUTER_MODEL = "openrouter/free";
  process.env.GROQ_API_KEY = "mock";
  process.env.GROQ_MODEL = "mock";
  process.env.CLOUDFLARE_MODEL = "@cf/openai/gpt-oss-20b";
  delete process.env.CLOUDFLARE_API_KEY;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  process.env.NEXUS_ENABLE_AI_FALLBACKS = "1";
  process.env.NEXUS_AI_VISITOR_SECRET = "local-test-secret-not-for-production";
  const actualFetch = globalThis.fetch;
  const calls: string[] = [];
  let march = 0;
  const origin = "https://nexus.example";
  const chatRequest = (model = "auto") => new NextRequest(`${origin}/api/ai/chat`, {
    method: "POST", headers: { origin, host: "nexus.example", "x-forwarded-for": `192.0.2.${++march}` },
    body: JSON.stringify({ model, messages: [{ role: "user", content: "Arithmetic practice" }] }),
  });
  const complete = (text: string) => Response.json({ choices: [{ message: { content: text }, finish_reason: "stop" }] });
  const limit = () => Response.json({}, { status: 429 });
  function mock(replies: Record<string, () => Response>, resetCooldowns = true) {
    if (resetCooldowns) resetProviderCooldowns();
    calls.length = 0;
    globalThis.fetch = async (input, options) => {
      const domain = new URL(String(input)).hostname;
      calls.push(domain);
      const reply = replies[domain];
      assert.ok(reply, `Unplanned request to ${domain}`);
      if (domain === "openrouter.ai") {
        const payload = JSON.parse(String(options?.body));
        assert.equal(payload.provider.data_collection, "deny");
        assert.equal(payload.provider.max_price.request, 0);
        assert.equal(payload.provider.max_price.completion, 0);
      }
      if (domain === "api.malibu.tech") {
        const payload = JSON.parse(String(options?.body));
        assert.equal(payload.stream, false);
        assert.equal(payload.model, "deepseek-v4.1-flash");
      }
      if (domain === "api.cloudflare.com") {
        const payload = JSON.parse(String(options?.body));
        assert.equal(payload.stream, false);
        assert.equal(payload.model, "@cf/openai/gpt-oss-20b");
        assert.equal(new URL(String(input)).pathname, `/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`);
        assert.equal(payload.provider, undefined);
        assert.equal(payload.reasoning_effort, "low");
      }
      return reply();
    };
  }
  try {
    mock({ "generativelanguage.googleapis.com": limit, "openrouter.ai": () => complete("fallback response") });
    const first = await chat.POST(chatRequest());
    assert.equal(await first.text(), "fallback response");
    assert.equal(first.headers.get("x-nexus-ai"), "provider=openrouter");
    assert.deepEqual(calls, ["openrouter.ai"]);
    assert.match(first.headers.get("set-cookie") ?? "", /HttpOnly; SameSite=Strict; Secure/);

    mock({ "generativelanguage.googleapis.com": limit, "openrouter.ai": limit, "api.groq.com": () => complete("groq response") });
    assert.equal(await (await chat.POST(chatRequest())).text(), "groq response");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com"]);

    mock({ "generativelanguage.googleapis.com": limit, "openrouter.ai": limit, "api.groq.com": limit });
    const unavailable = await chat.POST(chatRequest());
    assert.equal(unavailable.status, 503);
    assert.equal((await unavailable.json()).error, "all_ai_unavailable");
    assert.equal(calls.length, 3); // skips Cloudflare without a key or account ID

    mock({ "openrouter.ai": limit, "api.groq.com": limit, "generativelanguage.googleapis.com": () => Response.json({ promptFeedback: { blockReason: "SAFETY" } }) });
    const blocked = await chat.POST(chatRequest());
    assert.equal((await blocked.json()).error, "blocked");
    assert.equal(calls.length, 3);

    mock({ "generativelanguage.googleapis.com": limit, "openrouter.ai": () => complete(JSON.stringify({ summary: "Short summary", questions: [{ q: "What?", a: "This" }] })) });
    const result = await study.POST(new NextRequest(`${origin}/api/ai/study`, { method: "POST", headers: { origin, host: "nexus.example" }, body: JSON.stringify({text:"A study passage that is longer than forty characters."}) }));
    assert.equal((await result.json()).provider, "openrouter");

    mock({ "openrouter.ai": limit, "api.groq.com": limit, "generativelanguage.googleapis.com": () => Response.json({ candidates: [{ content: { parts: [{ text: "Gemini backup" }] } }] }) });
    assert.equal(await (await chat.POST(chatRequest())).text(), "Gemini backup");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com", "generativelanguage.googleapis.com"]);

    mock({ "openrouter.ai": () => complete("selected model only") });
    assert.equal(await (await chat.POST(chatRequest("nvidia/nemotron-3.5-lightning:free"))).text(), "selected model only");
    assert.deepEqual(calls, ["openrouter.ai"]);
    assert.equal((await chat.POST(chatRequest("arbitrary-paid-model"))).status, 400);
    assert.equal(calls.length, 1);

    mock({ "api.groq.com": () => complete("selected Groq only") });
    assert.equal(await (await chat.POST(chatRequest("groq"))).text(), "selected Groq only");
    assert.deepEqual(calls, ["api.groq.com"]);

    // Cloudflare needs a token and a 32-character account ID; a token alone is skipped.
    process.env.CLOUDFLARE_API_KEY = "mock";
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "generativelanguage.googleapis.com": () => Response.json({ candidates: [{ content: { parts: [{ text: "Gemini, no account id" }] } }] }) });
    assert.equal(await (await chat.POST(chatRequest())).text(), "Gemini, no account id");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com", "generativelanguage.googleapis.com"]);

    process.env.CLOUDFLARE_ACCOUNT_ID = "0123456789abcdef0123456789abcdef";
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": () => complete("Cloudflare reply") });
    const workers = await chat.POST(chatRequest());
    assert.equal(await workers.text(), "Cloudflare reply");
    assert.equal(workers.headers.get("x-nexus-ai"), "provider=cloudflare");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com", "api.cloudflare.com"]);

    // Daily neuron allocation spent (error 3036): fail closed to the next provider.
    const neurons = () => Response.json({ success: false, errors: [{ code: 3036, message: "Account limited" }] }, { status: 429 });
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": neurons, "generativelanguage.googleapis.com": () => Response.json({ candidates: [{ content: { parts: [{ text: "Gemini after neurons" }] } }] }) });
    assert.equal(await (await chat.POST(chatRequest())).text(), "Gemini after neurons");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com", "api.cloudflare.com", "generativelanguage.googleapis.com"]);

    // A model that needs the paid plan (403) must not stop the chain.
    const paidOnly = () => Response.json({ success: false, errors: [{ code: 5035, message: "This model requires a Workers Paid plan" }] }, { status: 403 });
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": paidOnly, "generativelanguage.googleapis.com": () => Response.json({ candidates: [{ content: { parts: [{ text: "Gemini after paid gate" }] } }] }) });
    assert.equal(await (await chat.POST(chatRequest())).text(), "Gemini after paid gate");

    // A wrong model name arrives as 400; it is not a content refusal.
    const noModel = () => Response.json({ success: false, errors: [{ code: 5007, message: "No such model" }] }, { status: 400 });
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": noModel, "generativelanguage.googleapis.com": () => Response.json({ candidates: [{ content: { parts: [{ text: "Gemini after bad model" }] } }] }) });
    assert.equal(await (await chat.POST(chatRequest())).text(), "Gemini after bad model");

    // A content refusal is never rerouted to another provider.
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": () => Response.json({ choices: [{ finish_reason: "content_filter", message: { content: "" } }] }), "generativelanguage.googleapis.com": () => Response.json({ candidates: [{ content: { parts: [{ text: "should not run" }] } }] }) });
    const refused = await chat.POST(chatRequest());
    assert.equal(refused.status, 422);
    assert.equal((await refused.json()).error, "blocked");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com", "api.cloudflare.com"]);

    // The structured study route keeps the same order.
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": () => complete(JSON.stringify({ summary: "S", questions: [{ q: "Q?", a: "A" }] })), "generativelanguage.googleapis.com": limit });
    const studyWorkers = await study.POST(new NextRequest(`${origin}/api/ai/study`, { method: "POST", headers: { origin, host: "nexus.example" }, body: JSON.stringify({text:"A study passage that is longer than forty characters."}) }));
    assert.equal((await studyWorkers.json()).provider, "cloudflare");

    // Third-party "free token" routers are a last resort: never touched while a
    // trusted provider answers, and skipped silently when their key is absent.
    // They only run at all when the flag turns them back on.
    process.env.NEXUS_ENABLE_THIRD_PARTY_PROVIDERS = "1";
    process.env.MALIBU_API_KEY = "mock";
    process.env.INFERWAY_API_KEY = "mock";
    mock({ "openrouter.ai": () => complete("trusted wins") });
    assert.equal(await (await chat.POST(chatRequest())).text(), "trusted wins");
    assert.deepEqual(calls, ["openrouter.ai"]);

    mock({
      "openrouter.ai": limit,
      "api.groq.com": limit,
      "api.cloudflare.com": neurons,
      "generativelanguage.googleapis.com": limit,
      "api.malibu.tech": limit,
      "api.inferway.ai": () => complete("inferway tail reply"),
    });
    const tail = await chat.POST(chatRequest());
    assert.equal(await tail.text(), "inferway tail reply");
    assert.equal(tail.headers.get("x-nexus-ai"), "provider=inferway");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com", "api.cloudflare.com", "generativelanguage.googleapis.com", "api.malibu.tech", "api.inferway.ai"]);

    // One AI API Key has no key here: it is skipped, not called.
    delete process.env.MALIBU_API_KEY;
    delete process.env.INFERWAY_API_KEY;
    delete process.env.NEXUS_ENABLE_THIRD_PARTY_PROVIDERS;
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": neurons, "generativelanguage.googleapis.com": limit });
    const noTail = await chat.POST(chatRequest());
    assert.equal(noTail.status, 503);
    assert.equal((await noTail.json()).error, "all_ai_unavailable");
    assert.equal(calls.length, 4);

    delete process.env.CLOUDFLARE_API_KEY;
    delete process.env.CLOUDFLARE_ACCOUNT_ID;

    process.env.NEXUS_ENABLE_AI_FALLBACKS = "0";
    mock({ "generativelanguage.googleapis.com": limit });
    const disabled = await chat.POST(chatRequest());
    assert.equal((await disabled.json()).error, "provider_quota");
    assert.equal(calls.length, 1);

    process.env.NEXUS_ENABLE_AI_FALLBACKS = "1";
    delete process.env.OPENROUTER_MODEL;
    const metadata = await (await chat.GET(chatRequest())).json();
    assert.equal(metadata.provider, "groq");
    assert.deepEqual(metadata.models.map((m: { id: string }) => m.id), ["groq", "gemini"]);
    assert.deepEqual(metadata.providers.map((p: { id: string }) => p.id), ["openrouter", "groq", "cloudflare", "gemini", "sambanova", "zai"]);
    // The three third-party routers stay out of the panel until the flag is on.
    process.env.NEXUS_ENABLE_THIRD_PARTY_PROVIDERS = "1";
    const withFlag = await (await chat.GET(chatRequest())).json();
    assert.deepEqual(withFlag.providers.map((p: { id: string }) => p.id), ["openrouter", "groq", "cloudflare", "gemini", "sambanova", "zai", "malibu", "inferway", "oneai"]);
    delete process.env.NEXUS_ENABLE_THIRD_PARTY_PROVIDERS;

    // Cloudflare reports as the first provider when it is the only one left, but it
    // is a fallback: it is not offered as a manual choice in the selector.
    process.env.CLOUDFLARE_API_KEY = "mock";
    process.env.CLOUDFLARE_ACCOUNT_ID = "0123456789abcdef0123456789abcdef";
    delete process.env.GROQ_API_KEY;
    const workersMeta = await (await chat.GET(chatRequest())).json();
    assert.equal(workersMeta.provider, "cloudflare");
    assert.equal(workersMeta.model, "@cf/openai/gpt-oss-20b");
    assert.deepEqual(workersMeta.models.map((m: { id: string }) => m.id), ["gemini"]);
    process.env.GROQ_API_KEY = "mock";
    delete process.env.CLOUDFLARE_API_KEY;
    delete process.env.CLOUDFLARE_ACCOUNT_ID;

    // A key the visitor typed in the page is used for that request when the
    // deployment has none, and an environment key always wins over it.
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "generativelanguage.googleapis.com": limit, "api.sambanova.ai": () => complete("sambanova with visitor key") });
    const visitorKeyed = await chat.POST(new NextRequest(`${origin}/api/ai/chat`, {
      method: "POST",
      headers: { origin, host: "nexus.example", "x-forwarded-for": `192.0.2.${++march}` },
      body: JSON.stringify({ model: "auto", keys: { sambanova: "visitor-mock-key" }, messages: [{ role: "user", content: "Arithmetic practice" }] }),
    }));
    assert.equal(await visitorKeyed.text(), "sambanova with visitor key");
    assert.equal(visitorKeyed.headers.get("x-nexus-ai"), "provider=sambanova");

    process.env.SAMBANOVA_API_KEY = "env-mock-key";
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "generativelanguage.googleapis.com": limit, "api.sambanova.ai": () => complete("sambanova with env key") });
    const envWins = await chat.POST(new NextRequest(`${origin}/api/ai/chat`, {
      method: "POST",
      headers: { origin, host: "nexus.example", "x-forwarded-for": `192.0.2.${++march}` },
      body: JSON.stringify({ model: "auto", keys: { sambanova: "visitor-mock-key" }, messages: [{ role: "user", content: "Arithmetic practice" }] }),
    }));
    assert.equal(await envWins.text(), "sambanova with env key");
    delete process.env.SAMBANOVA_API_KEY;

    // A provider answering 402 (payment required) is a quota refusal: it cools
    // down and the chain continues instead of stopping the request.
    process.env.SAMBANOVA_API_KEY = "mock";
    process.env.ZAI_API_KEY = "mock";
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "generativelanguage.googleapis.com": limit, "api.sambanova.ai": () => Response.json({ detail: "payment required" }, { status: 402 }), "api.z.ai": () => complete("answered after the 402") });
    const after402 = await chat.POST(new NextRequest(`${origin}/api/ai/chat`, {
      method: "POST",
      headers: { origin, host: "nexus.example", "x-forwarded-for": `192.0.2.${++march}` },
      body: JSON.stringify({ model: "auto", messages: [{ role: "user", content: "Arithmetic practice" }] }),
    }));
    assert.equal(await after402.text(), "answered after the 402");
    assert.equal(after402.headers.get("x-nexus-ai"), "provider=zai");
    assert.deepEqual(calls.slice(-2), ["api.sambanova.ai", "api.z.ai"]);
    delete process.env.SAMBANOVA_API_KEY;
    delete process.env.ZAI_API_KEY;

    // A pinned provider is the only one called, and its refusal comes back as an
    // error that names the reason instead of a silent reroute.
    const pinnedRequest = (provider: string) => new NextRequest(`${origin}/api/ai/chat`, {
      method: "POST",
      headers: { origin, host: "nexus.example", "x-forwarded-for": `192.0.2.${++march}` },
      body: JSON.stringify({ model: "auto", provider, keys: { sambanova: "visitor-mock-key" }, messages: [{ role: "user", content: "ping" }] }),
    });
    // Pinned but not enabled on this deployment: said plainly, no provider call.
    mock({ "api.sambanova.ai": () => complete("should not be called") });
    const pinnedOff = await chat.POST(pinnedRequest("sambanova"));
    assert.equal(pinnedOff.status, 400);
    assert.equal((await pinnedOff.json()).error, "provider_not_ready");
    assert.deepEqual(calls, []);

    process.env.SAMBANOVA_API_KEY = "env-mock-key";
    mock({ "api.sambanova.ai": () => Response.json({ error: "no" }, { status: 402 }) });
    const pinned = await chat.POST(pinnedRequest("sambanova"));
    assert.equal(pinned.status, 503);
    const pinnedBody = await pinned.json();
    assert.equal(pinnedBody.error, "provider_failed");
    assert.deepEqual(calls, ["api.sambanova.ai"]);

    mock({ "api.sambanova.ai": () => complete("pinned answer") });
    const pinnedOk = await chat.POST(pinnedRequest("sambanova"));
    assert.equal(await pinnedOk.text(), "pinned answer");
    assert.deepEqual(calls, ["api.sambanova.ai"]);
    delete process.env.SAMBANOVA_API_KEY;

    // The key test spends the visitor's key only and answers with a reason.
    const probeRequest = () => new NextRequest(`${origin}/api/ai/chat/probe`, {
      method: "POST",
      headers: { origin, host: "nexus.example", "x-forwarded-for": `192.0.2.${++march}` },
      body: JSON.stringify({ provider: "sambanova", keys: { sambanova: "visitor-mock-key" } }),
    });
    mock({ "api.sambanova.ai": () => complete("pong") });
    assert.equal((await (await probe.POST(probeRequest())).json()).ok, true);
    mock({ "api.sambanova.ai": () => Response.json({}, { status: 401 }) });
    const probeBad = await (await probe.POST(probeRequest())).json();
    assert.equal(probeBad.ok, false);
    assert.equal(probeBad.reason, "invalid_key");

    // Nothing configured at all: refused at once, and not one provider is called.
    const geminiKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    process.env.NEXUS_ENABLE_AI_FALLBACKS = "0";
    mock({});
    const none = await chat.POST(chatRequest());
    assert.equal(none.status, 503);
    assert.equal((await none.json()).error, "not_configured");
    assert.equal(calls.length, 0);
    process.env.GEMINI_API_KEY = geminiKey;
    process.env.NEXUS_ENABLE_AI_FALLBACKS = "1";

    // Every provider refuses: one classified error that names what each said.
    process.env.OPENROUTER_MODEL = "openrouter/free";
    mock({ "openrouter.ai": limit, "api.groq.com": limit, "api.cloudflare.com": neurons, "generativelanguage.googleapis.com": limit });
    const allDown = await chat.POST(chatRequest());
    assert.equal(allDown.status, 503);
    const allDownBody = await allDown.json();
    assert.equal(allDownBody.error, "all_ai_unavailable");
    assert.ok(Array.isArray(allDownBody.attempts) && allDownBody.attempts.length >= 2);
    assert.deepEqual(allDownBody.attempts.map((a: { provider: string }) => a.provider), ["openrouter", "groq"]);
    assert.ok(allDownBody.attempts.every((a: { reason: string }) => a.reason === "quota"));

    // A provider that just refused is not asked again straight away, so the next
    // visitor reaches the one that still answers instead of paying the timeout.
    resetProviderCooldowns();
    mock({ "openrouter.ai": limit, "api.groq.com": () => complete("groq first") });
    assert.equal(await (await chat.POST(chatRequest())).text(), "groq first");
    assert.deepEqual(calls, ["openrouter.ai", "api.groq.com"]);
    mock({ "api.groq.com": () => complete("groq after cooldown") }, false);
    assert.equal(await (await chat.POST(chatRequest())).text(), "groq after cooldown");
    assert.deepEqual(calls, ["api.groq.com"]);

    const firstVisitor = aiVisitor(chatRequest());
    const cookie = firstVisitor.attach(new Response()).headers.get("set-cookie")!.split(";", 1)[0];
    for (let i = 0; i < 11; i++) {
      const request = new NextRequest(`${origin}/api/ai/chat`, { headers: { cookie, "x-forwarded-for": `198.51.100.${i}` } });
      assert.equal(aiVisitor(request).limit().allowed, i < 10);
    }
    console.log("PASS: provider priority, price/privacy constraints, missing keys, disabled state, quota and moderation handling, Cloudflare free-tier fallback, structured study fallback, third-party last-resort tail, no-provider refusal, per-provider cooldown, anonymous browser limit across IPs");
  } finally { globalThis.fetch = actualFetch; }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
