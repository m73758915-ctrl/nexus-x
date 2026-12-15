import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import * as chat from "../src/app/api/ai/chat/route";
import * as study from "../src/app/api/ai/study/route";
import { aiVisitor } from "../src/lib/ai/visitor";

// Local mocked network only. Never uses or tests a real API credential.
async function main() {
  process.env.GEMINI_API_KEY = "mock";
  process.env.OPENROUTER_API_KEY = "mock";
  process.env.OPENROUTER_MODEL = "openrouter/free";
  process.env.GROQ_API_KEY = "mock";
  process.env.GROQ_MODEL = "mock";
  process.env.CEREBRAS_MODEL = "mock";
  delete process.env.CEREBRAS_API_KEY;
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
  function mock(replies: Record<string, () => Response>) {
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
    assert.equal(calls.length, 3); // skips Cerebras without a key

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

    const firstVisitor = aiVisitor(chatRequest());
    const cookie = firstVisitor.attach(new Response()).headers.get("set-cookie")!.split(";", 1)[0];
    for (let i = 0; i < 11; i++) {
      const request = new NextRequest(`${origin}/api/ai/chat`, { headers: { cookie, "x-forwarded-for": `198.51.100.${i}` } });
      assert.equal(aiVisitor(request).limit().allowed, i < 10);
    }
    console.log("PASS: provider priority, price/privacy constraints, missing keys, disabled state, quota and moderation handling, structured study fallback, anonymous browser limit across IPs");
  } finally { globalThis.fetch = actualFetch; }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
