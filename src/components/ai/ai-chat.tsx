"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CircleStop, KeyRound, Send, Trash2, UserRound } from "lucide-react";
import type { ChatModel } from "@/lib/ai/models";
import { useI18n } from "@/components/providers/i18n-provider";
import { CopyButton } from "@/components/ui/copy-button";
import { ChatMarkdown } from "@/components/ai/chat-markdown";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    title: "برو · OFOQ AI",
    subtitle: "أنا برو، مساعدك في أُفُق. اختر موديل المحادثة أو دع الوضع التلقائي يختار.",
    placeholder: "اكتب سؤالك… (Enter للإرسال، Shift+Enter لسطر جديد)",
    send: "إرسال",
    stop: "إيقاف",
    clear: "محادثة جديدة",
    you: "أنت",
    assistant: "برو",
    thinking: "برو يفكّر…",
    emptyTitle: "أهلاً، أنا برو",
    emptyBody: "اسألني عن الدراسة أو البرمجة أو أدوات أُفُق، أو ابدأ بأحد هذه:",
    suggestions: [
      "اشرح لي التكامل بالعكس بخطوات بسيطة",
      "لخّص لي هذا النص في خمس نقاط: ",
      "صحّح الجملة الإنجليزية التالية واشرح الخطأ: ",
    ],
    statusTitle: "حالة الاتصال",
    providersTitle: "المزوّدون وترتيب التحويل الاحتياطي",
    providersNote:
      "الوضع التلقائي يجرّب من الأعلى إلى الأسفل: إذا لم يرد مزوّد انتقل إلى الذي بعده، وأول رد يصل هو ما تراه. المزوّد الذي رد فعلًا يُعلَّم بالأسفل.",
    providersNoteExtra:
      "آخر ثلاثة مزوّدين ملاذ أخير: لا يُجرَّبون إلا بعد فشل الباقي، وبمهلة أقصر.",
    lastResort:
      " وإذا فشلوا كلهم، كملاذ أخير فقط، يُجرّب Malibu ثم Inferway ثم One AI API Key عند تفعيل مفاتيحها.",
    providerReady: "مفعّل",
    providerOff: "غير مفعّل",
    providerUnknown: "غير معروف الآن",
    provider: "أول مزوّد في الوضع التلقائي",
    keysTitle: "مفاتيحك الخاصة (اختياري)",
    keysNote: "إذا الموقع ما عنده مفتاح لمزوّد، حط مفتاحك هنا. بينحفظ بمتصفحك فقط، وما بينحفظ على السيرفر ولا بينطبع بأي سجل. مفتاح الموقع يبقى الأولوية إذا موجود.",
    keysClear: "مسح",
    keysPlaceholder: "الصق المفتاح",
    model: "الموديل الأول",
    keyReady: "المحادثة جاهزة",
    statusChecking: "جارٍ التحقق…",
    keyMissing: "المحادثة غير متاحة الآن",
    keyMissingBody:
      "الخدمة متوقفة الآن، ولن نتظاهر بأنها تعمل. بقية الموقع — كل الأدوات — تعمل بدون خادم.",
    statusUnknown: "تعذّر التحقق من حالة الاتصال",
    statusLimited: "الخادم يستقبل طلبات كثيرة الآن",
    statusUnknownBody:
      "لم نستطع قراءة حالة الخادم هذه اللحظة، وهذا لا يعني أن المفتاح ناقص. جرّب الإرسال، وإن فشل فأعد تحميل الصفحة.",
    statusLimitedBody:
      "تجاوزنا حد الطلبات مؤقتاً، فلم نستطع قراءة حالة المفتاح. المفتاح سليم — انتظر دقيقة ثم أعد تحميل الصفحة.",
    chatUnavailable: "المحادثة غير متاحة الآن",
    notSaved:
      "وضع تلقائي: النص وسياق المحادثة يذهبان عبر خادم الموقع إلى OpenRouter أولاً عند توفره، ثم Groq عند تفعيله، ثم Cloudflare Workers AI عند تفعيله، ثم Gemini. الموقع لا يحفظ سجل المحادثة، والمزوّد الذي يرد قد يحتفظ بالطلب مدة تحددها سياسته الخاصة.",
    modelChoice: "موديل المحادثة",
    auto: "تلقائي",
    freeModel: "مجاني",
    answeredBy: "آخر رد من",
    chosenDisclosure: (provider: string) => `النص وسياق المحادثة يُرسلان إلى ${provider} فقط عبر خادم الموقع. الموقع لا يحفظ المحادثة، وقد يحتفظ المزوّد بالطلب مدة تحددها سياسته.`,
    errors: {
      provider_unavailable: "الموديل المختار غير متاح الآن. اختر تلقائي أو جرّب لاحقاً.",
      not_configured: "المحادثة غير متاحة الآن. جرّب الأدوات من صفحة الأدوات، فهي تعمل بدون خادم.",
      invalid_key: "تعذّر تشغيل المحادثة الآن. أعد المحاولة بعد قليل.",
      rate_limited: "تجاوزنا حد الطلبات المجاني مؤقتاً. انتظر دقيقة ثم أعد المحاولة.",
      daily_limit: "وصلت إلى الحد اليومي للطلبات. جرّب لاحقاً أو استخدم الأدوات المحلية.",
      all_ai_unavailable: "كل مزوّدات الذكاء الاصطناعي رفضت الطلب أو تجاوزت حدها المجاني هلق. جرّب بعد دقيقة؛ الأدوات التي تعمل محلياً لا تتأثر.",
      timeout: "المزوّدون ما ردّوا خلال ٣٥ ثانية، فوقفت الطلب بدل ما يضل «يفكّر». جرّب مرة ثانية بعد لحظات.",
      provider_quota: "وصل Gemini إلى حد الاستخدام. جرّب لاحقاً؛ الأدوات التي تعمل محلياً لا تتأثر.",
      upstream: "تعذّر الوصول إلى Gemini الآن. أعد المحاولة بعد قليل.",
      bad_request: "الطلب غير صالح أو طويل جداً. اختصر رسالتك ثم أرسل.",
      forbidden: "هذا الطلب لم يأتِ من الموقع نفسه، فتم رفضه.",
      network: "انقطع الاتصال. تحقّق من الشبكة وأعد المحاولة.",
      empty_reply: "وصل رد فارغ من Gemini: الخادم استلم استجابة بلا نص. السبب مسجّل على الخادم، أعد المحاولة بعد قليل.",
      blocked: "المزوّد رفض الرد على هذه الرسالة (فلتر المحتوى). جرّب صياغة أخرى.",
      model_missing: "المحادثة غير متاحة الآن. أعد المحاولة بعد قليل.",
    } as Record<string, string>,
  },
  en: {
    title: "Broo · OFOQ AI",
    subtitle: "I’m Broo, your OFOQ assistant. Pick a model or let Auto choose.",
    placeholder: "Ask anything… (Enter to send, Shift+Enter for a new line)",
    send: "Send",
    stop: "Stop",
    clear: "New chat",
    you: "You",
    assistant: "Broo",
    thinking: "Broo is thinking…",
    emptyTitle: "Hi, I’m Broo",
    emptyBody: "Ask me about studying, coding, or the OFOQ tools, or start with one of these:",
    suggestions: [
      "Explain integration by parts step by step",
      "Summarise this text in five bullets: ",
      "Correct this English sentence and explain the mistake: ",
    ],
    statusTitle: "Connection status",
    providersTitle: "Providers and fallback order",
    providersNote:
      "Auto tries them from the top down: if a provider does not answer, the next one takes over, and the first reply that arrives is what you see. The provider that answered is marked below.",
    providersNoteExtra:
      "The last three are a last resort: they are only tried after the others fail, and with a shorter timeout.",
    lastResort:
      " If all of those fail, and only then, Malibu, Inferway and One AI API Key are tried when their keys are enabled.",
    providerReady: "Enabled",
    providerOff: "Not enabled",
    providerUnknown: "Unknown right now",
    provider: "First provider in Auto",
    keysTitle: "Your own keys (optional)",
    keysNote: "If the site has no key for a provider, put yours here. It is saved in this browser only, never stored on the server and never logged. A key the site already has always wins.",
    keysClear: "Clear",
    keysPlaceholder: "Paste the key",
    model: "First model",
    keyReady: "Chat is ready",
    statusChecking: "Checking…",
    keyMissing: "Chat is unavailable right now",
    keyMissingBody:
      "The service is down right now, and we will not pretend otherwise. The rest of the site, every tool, works without a server.",
    statusUnknown: "Couldn't check the connection",
    statusLimited: "The server is rate limiting right now",
    statusUnknownBody:
      "We could not read the server status just now, which does not mean the key is missing. Try sending; if that fails, reload the page.",
    statusLimitedBody:
      "We hit the request limit, so the key status could not be read. The key itself is fine — wait a minute and reload the page.",
    chatUnavailable: "Chat is unavailable right now",
    notSaved:
      "In Auto, your text and recent chat go through this site to OpenRouter first when enabled, then Groq if enabled, then Cloudflare Workers AI if enabled, then Gemini. The site does not save your chat, and the provider that answers may keep the request for as long as its own policy allows.",
    modelChoice: "Chat model",
    auto: "Auto",
    freeModel: "free",
    answeredBy: "Last answer from",
    chosenDisclosure: (provider: string) => `Your text and recent chat are sent only to ${provider} through this site. The site does not save the chat, and the provider may keep the request for as long as its own policy allows.`,
    errors: {
      provider_unavailable: "The selected model is unavailable. Choose Auto or try again later.",
      not_configured: "Chat is unavailable right now. The tools page works without a server.",
      invalid_key: "Chat could not start just now. Try again in a moment.",
      rate_limited: "The free request limit was hit. Wait a minute and try again.",
      daily_limit: "You reached the daily request limit. Try later or use the local tools.",
      all_ai_unavailable: "Every AI provider declined the request or hit its free limit just now. Try again in a minute; local tools are unaffected.",
      timeout: "No provider answered within 35 seconds, so the request was stopped instead of leaving it thinking. Try again in a moment.",
      provider_quota: "Gemini reached its usage limit. Try again later; local tools are unaffected.",
      upstream: "Could not reach Gemini right now. Try again shortly.",
      bad_request: "That request was not valid or too long. Shorten it and send again.",
      forbidden: "That request did not come from this site, so it was rejected.",
      network: "The connection dropped. Check your network and try again.",
      empty_reply: "Gemini sent an empty reply: the server got a response with no text. The reason is in the server log; try again in a moment.",
      blocked: "The provider declined to answer this message (content filter). Try rephrasing it.",
      model_missing: "Chat is unavailable right now. Try again in a moment.",
    } as Record<string, string>,
  },
};

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface Status {
  configured: boolean;
  model: string;
  provider: string;
  models?: ChatModel[];
  providers?: { id: string; name: string; ready: boolean; model: string | null; keyVar?: string }[];
}

/** The chain as the route walks it, so all four show even before the status call answers. */
const PROVIDER_ORDER = ["openrouter", "groq", "cloudflare", "gemini"] as const;
const PROVIDER_NAMES: Record<string, string> = {
  openrouter: "OpenRouter",
  groq: "Groq",
  cloudflare: "Cloudflare Workers AI",
  gemini: "Gemini",
  malibu: "Malibu",
  inferway: "Inferway",
  oneai: "One AI API Key",
};

/**
 * A reply that never arrives must not become a spinner that never stops. The
 * server has its own 40s budget; these two are the browser's backstop, one for
 * a provider that never starts answering and one for a stream that stalls.
 */
const FIRST_BYTE_TIMEOUT_MS = 35_000;
const TOTAL_TIMEOUT_MS = 90_000;

/** What the server reported for each provider it passed on, in the visitor's words. */
const ATTEMPT_REASON: Record<string, { ar: string; en: string }> = {
  quota: { ar: "تجاوز الحد المجاني", en: "free quota used up" },
  invalid_key: { ar: "المفتاح مرفوض", en: "key rejected" },
  model_missing: { ar: "الموديل غير موجود", en: "model not found" },
  cooling: { ar: "موقوف مؤقتاً بعد فشل سابق", en: "paused after an earlier failure" },
  timeout: { ar: "ما ردّ بوقته", en: "did not answer in time" },
  budget: { ar: "خلص وقت المحاولة", en: "ran out of the shared time" },
  empty: { ar: "رد فاضي", en: "empty reply" },
  blocked: { ar: "رفض الطلب", en: "declined the request" },
  missing_key: { ar: "ما في مفتاح", en: "no key set" },
  unavailable: { ar: "غير متاح", en: "unavailable" },
};

/** Where the visitor's own keys live: this browser, and nowhere else. */
const KEYS_STORAGE = "ofoq-ai-keys";

const uid = () => Math.random().toString(36).slice(2, 10);

export function AiChat() {
  const { lang } = useI18n();
  const L = text[lang];
  const [status, setStatus] = useState<Status | null>(null);
  // A failed status check is not the same as "no key": keep the two apart.
  const [statusError, setStatusError] = useState<"rate_limited" | "unreachable" | null>(null);
  const [choice, setChoice] = useState("auto");
  const [lastProvider, setLastProvider] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  // Visitor-supplied keys. Read once from this browser, written back on change,
  // sent with a request and never stored server-side.
  const [keys, setKeys] = useState<Record<string, string>>({});
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEYS_STORAGE);
      if (raw) setKeys(JSON.parse(raw) as Record<string, string>);
    } catch {
      /* a blocked or broken storage just means no saved keys */
    }
  }, []);
  const saveKey = (id: string, value: string) => {
    setKeys((current) => {
      const next = { ...current };
      const trimmed = value.trim();
      if (trimmed) next[id] = trimmed;
      else delete next[id];
      try {
        window.localStorage.setItem(KEYS_STORAGE, JSON.stringify(next));
      } catch {
        /* ignore quota/private-mode failures */
      }
      return next;
    });
  };
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/ai/chat", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          // 429 is the platform's rate limit, not a missing key; anything else
          // is a failed check. Neither may be reported as "no key set".
          if (alive) setStatusError(response.status === 429 ? "rate_limited" : "unreachable");
          return;
        }
        const data = (await response.json()) as Status;
        if (alive) {
          setStatus(data);
          setStatusError(null);
        }
      })
      .catch(() => {
        if (alive) setStatusError("unreachable");
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages]);

  const send = useCallback(
    async (raw?: string) => {
      const content = (raw ?? input).trim();
      if (!content || streaming) return;
      // The status check already knows whether this deployment has any usable
      // provider. Sending anyway would only buy a spinner and a 503.
      if (status && !status.configured) {
        setError("not_configured");
        return;
      }

      const history = [...messages, { id: uid(), role: "user" as const, content }];
      const assistantId = uid();
      setMessages([...history, { id: assistantId, role: "assistant", content: "" }]);
      setInput("");
      setError(null);
      setErrorDetail(null);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      let timedOut = false;
      let accumulated = "";
      const firstByteTimer = setTimeout(() => {
        if (!accumulated) {
          timedOut = true;
          controller.abort();
        }
      }, FIRST_BYTE_TIMEOUT_MS);
      const totalTimer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, TOTAL_TIMEOUT_MS);

      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history,
            model: choice,
            keys: Object.fromEntries(Object.entries(keys).filter(([, value]) => value.trim().length > 0)),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          let code = response.status === 429 ? "rate_limited" : "upstream";
          try {
            const data = (await response.json()) as {
              error?: string;
              message?: string;
              attempts?: { provider: string; reason: string }[];
            };
            if (data?.error) code = data.error;
            if (Array.isArray(data?.attempts) && data.attempts.length > 0) {
              const keys = new Map((status?.providers ?? []).map((provider) => [provider.id, provider.keyVar]));
              setErrorDetail(
                data.attempts
                  .map((attempt) => {
                    const name = PROVIDER_NAMES[attempt.provider] ?? attempt.provider;
                    const reason = ATTEMPT_REASON[attempt.reason]?.[lang] ?? attempt.reason;
                    const keyVar = attempt.reason === "invalid_key" ? keys.get(attempt.provider) : null;
                    return keyVar ? `${name}: ${reason} (${keyVar})` : `${name}: ${reason}`;
                  })
                  .join(" · "),
              );
            }
          } catch {
            /* keep the generic code */
          }
          setError(code);
          setMessages(history);
          setStreaming(false);
          return;
        }

        setLastProvider(response.headers.get("X-Nexus-AI")?.match(/(?:^|;)provider=(gemini|openrouter|groq|cloudflare|malibu|inferway|oneai)(?:;|$)/)?.[1] ?? null);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          accumulated += decoder.decode(value, { stream: true });
          const snapshot = accumulated;
          setMessages((current) =>
            current.map((message) =>
              message.id === assistantId ? { ...message, content: snapshot } : message,
            ),
          );
        }

        if (!accumulated.trim()) {
          setError("upstream");
          setMessages(history);
        }
      } catch (caught) {
        if (timedOut) {
          // Our own clock ran out. Say so, and drop an answer bubble that never
          // got a single character.
          setError("timeout");
          if (!accumulated) setMessages(history);
        } else if ((caught as Error)?.name !== "AbortError") {
          setError("network");
        }
      } finally {
        clearTimeout(firstByteTimer);
        clearTimeout(totalTimer);
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [input, messages, streaming, choice, status, lang, keys],
  );

  const stop = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const clear = () => {
    abortRef.current?.abort();
    setMessages([]);
    setLastProvider(null);
    setError(null);
    setErrorDetail(null);
    setInput("");
    inputRef.current?.focus();
  };

  const configured = status?.configured ?? false;
  // Readiness is the only thing the server tells us; an unknown one says so
  // rather than guessing.
  // The server owns the list: whatever it reports is the chain, in its order.
  // Until the status lands, the trusted four stand in. A provider switched off
  // behind an environment flag therefore never shows up here at all.
  const providerRows = useMemo(() => {
    const fromServer = status?.providers ?? [];
    if (fromServer.length > 0) {
      return fromServer.map((provider) => ({
        id: provider.id,
        name: provider.name ?? PROVIDER_NAMES[provider.id] ?? provider.id,
        ready: typeof provider.ready === "boolean" ? provider.ready : null,
        model: provider.model ?? null,
      }));
    }
    return PROVIDER_ORDER.map((id) => ({
      id,
      name: PROVIDER_NAMES[id],
      ready: null as boolean | null,
      model: null as string | null,
    }));
  }, [status]);
  const showLastResort = providerRows.some((provider) => provider.id === "malibu" || provider.id === "inferway" || provider.id === "oneai");
  // Until the status check answers we know nothing, and a page must not tell a
  // visitor the service is off before it has asked. So: checking, then ready,
  // then unavailable. A failed check is not a "no" either; the composer stays
  // open and the send reports the real outcome.
  const checking = status === null && statusError === null;
  const canChat = status === null || configured;
  const showEmpty = messages.length === 0;
  const errorText = useMemo(() => (error ? (L.errors[error] ?? L.errors.upstream) : null), [error, L]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_290px]">
      <div className="nx-glass flex min-h-[460px] flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-gold/50 bg-black shadow-[0_0_0_3px_var(--nx-accent-soft)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/broo-avatar.webp" alt={L.assistant} className="size-full object-cover" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-main">
              {L.title}
            </p>
            <p className="truncate text-[12px] text-soft">{L.subtitle}</p>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[12px] font-medium",
                checking
                  ? "border-line bg-main/[0.03] text-soft"
                  : configured && !statusError
                    ? "border-ok/30 bg-ok/10 text-ok"
                    : "border-warn/40 bg-warn/[0.14] text-main",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  checking ? "bg-soft/60" : configured && !statusError ? "bg-ok" : "bg-warn",
                )}
              />
              {checking
                ? L.statusChecking
                : statusError === "rate_limited"
                  ? L.statusLimited
                  : statusError
                    ? L.statusUnknown
                    : configured
                      ? L.keyReady
                      : L.keyMissing}
            </span>
            {messages.length > 0 ? (
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-main"
              >
                <Trash2 className="size-3" />
                {L.clear}
              </button>
            ) : null}
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-4" style={{ maxHeight: "58vh" }}>
          {showEmpty ? (
            <div className="mx-auto max-w-md py-6 text-center">
              <span className="mx-auto block size-24 overflow-hidden rounded-full border-2 border-gold/60 bg-black shadow-[0_0_0_6px_var(--nx-accent-soft),0_18px_40px_-18px_var(--nx-accent)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/broo-avatar.webp" alt={L.assistant} className="size-full object-cover" />
              </span>
              <p className="mt-3 text-sm font-semibold text-main">{L.emptyTitle}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-soft">{L.emptyBody}</p>
              <div className="mt-3 flex flex-col gap-1.5">
                {L.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setInput(suggestion);
                      inputRef.current?.focus();
                    }}
                    className="rounded-xl border border-line bg-main/[0.02] px-3 py-2 text-start text-[12px] text-muted transition hover:border-line-strong hover:text-main"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => {
              const isUser = message.role === "user";
              const isGenerating = !isUser && streaming && index === messages.length - 1;
              return (
                <div key={message.id} className={cn("flex gap-2.5", isUser ? "flex-row-reverse" : "flex-row")}>
                  <span
                    className={cn(
                      "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-line",
                      isUser ? "bg-main/[0.04] text-muted" : "overflow-hidden border-gold/50 bg-black p-0",
                    )}
                  >
                    {isUser ? (
                      <UserRound className="size-3.5" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/brand/broo-avatar.webp" alt={L.assistant} className="size-full object-cover" />
                    )}
                  </span>
                  <div className={cn("min-w-0 max-w-[85%]", isUser && "text-end")}>
                    <div
                      className={cn(
                        "max-w-[68ch] break-words rounded-2xl px-3 py-2 text-[13px] leading-relaxed",
                        isUser
                          ? "whitespace-pre-wrap bg-gradient-to-br from-accent/22 to-accent-2/18 text-main"
                          : "border border-gold/25 bg-accent/[0.06] text-main",
                      )}
                      dir="auto"
                    >
                      {isUser ? (
                        message.content
                      ) : (
                        <>
                          {isGenerating ? (
                            <span className="mb-2 flex items-center gap-2.5">
                              <img
                                src="/brand/broo-working.gif"
                                alt={L.thinking}
                                className="size-24 shrink-0 rounded-2xl border border-gold/50 object-cover shadow-[0_0_0_4px_var(--nx-accent-soft)]"
                              />
                              {!message.content ? <span className="text-soft">{L.thinking}</span> : null}
                            </span>
                          ) : null}
                          {message.content ? (
                            <ChatMarkdown text={message.content} />
                          ) : !isGenerating && streaming ? (
                            <span className="text-soft">{L.thinking}</span>
                          ) : null}
                        </>
                      )}
                    </div>
                    {!isUser && message.content ? (
                      <CopyButton value={message.content} className="mt-1 border-0 px-1.5 py-0.5 text-[12px]" />
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {errorText ? (
          <div className="mx-3 mb-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger sm:mx-4">
            <p>{errorText}</p>
            {errorDetail ? (
              <p className="mt-1 break-words font-mono text-[12px] text-danger/80" dir="ltr">
                {errorDetail}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="border-t border-line p-3 sm:p-4">
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              aria-describedby="nexus-chat-routing"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              rows={2}
              placeholder={canChat ? L.placeholder : L.chatUnavailable}
              disabled={!canChat || streaming}
              dir="auto"
              className="nx-input max-h-40 min-h-[2.75rem] flex-1 resize-none py-2.5 text-[13px] disabled:opacity-60"
            />
            {streaming ? (
              <button
                type="button"
                onClick={stop}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:text-main"
                aria-label={L.stop}
              >
                <CircleStop className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void send()}
                disabled={!canChat || !input.trim()}
                className="grid size-10 shrink-0 place-items-center rounded-xl nx-primary transition disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={L.send}
              >
                <Send className="size-4 rtl:-scale-x-100" />
              </button>
            )}
          </div>
          {Boolean(status?.models?.length) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
              <label className="nx-xs text-soft" htmlFor="nexus-chat-model">{L.modelChoice}</label>
              <select className="nx-select nx-input w-fit max-w-full text-xs" id="nexus-chat-model" value={choice} onChange={e => setChoice(e.target.value)} disabled={streaming}>
                <option value="auto">{L.auto}</option>
                {status?.models?.map((model) => <option key={model.id} value={model.id}>{model.label}{model.provider === "openrouter" ? ` · ${L.freeModel}` : ""}</option>)}
              </select>
              {lastProvider ? <span className="nx-xs text-soft">{L.answeredBy}: <bdi>{lastProvider}</bdi></span> : null}
            </div>
          )}
          <p className="mt-2 text-[12px] leading-relaxed text-soft" id="nexus-chat-routing">{choice === "auto" ? `${L.notSaved}${showLastResort ? L.lastResort : ""}` : L.chosenDisclosure(choice === "gemini" ? "Gemini" : choice === "groq" ? "Groq" : "OpenRouter")}</p>
        </div>
      </div>

      <aside className="flex flex-col gap-3">
        <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">{L.providersTitle}</p>
          <ol className="mt-2.5 flex flex-col gap-1.5 text-[12px]">
            {providerRows.map((provider, position) => (
              <li
                key={provider.id}
                data-provider={provider.id}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2 py-1.5",
                  lastProvider === provider.id ? "border-ok/45 bg-ok/10" : "border-line bg-main/[0.02]",
                )}
              >
                <span className="tabular grid size-4 shrink-0 place-items-center rounded-full border border-line text-[10px] text-soft">
                  {position + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-main" dir="ltr">{provider.name}</span>
                <span
                  className={cn(
                    "shrink-0 text-[11px]",
                    provider.ready === true ? "text-ok" : provider.ready === false ? "text-soft" : "text-warn",
                  )}
                >
                  {provider.ready === true ? L.providerReady : provider.ready === false ? L.providerOff : L.providerUnknown}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[12px] leading-relaxed text-soft">{L.providersNote}{showLastResort ? ` ${L.providersNoteExtra}` : ""}</p>
          <details className="mt-2 border-t border-line pt-2">
            <summary className="cursor-pointer text-[12px] font-medium text-soft">{L.keysTitle}</summary>
            <p className="mt-1.5 text-[11px] leading-relaxed text-soft">{L.keysNote}</p>
            <div className="mt-2 flex flex-col gap-1.5">
              {providerRows.map((provider) => (
                <div key={provider.id} className="flex items-center gap-1.5">
                  <span className="w-20 shrink-0 truncate text-[11px] text-soft" dir="ltr">{provider.name}</span>
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    dir="ltr"
                    value={keys[provider.id] ?? ""}
                    onChange={(event) => saveKey(provider.id, event.target.value)}
                    placeholder={L.keysPlaceholder}
                    aria-label={`${provider.name} API key`}
                    className="nx-input min-w-0 flex-1 px-2 py-1 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => saveKey(provider.id, "")}
                    aria-label={`${L.keysClear} ${provider.name}`}
                    className="grid size-6 shrink-0 place-items-center rounded-md border border-line text-soft transition hover:text-main"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          </details>
          {lastProvider ? (
            <p
              data-answered-by={lastProvider}
              className="mt-2 rounded-lg border border-ok/35 bg-ok/10 px-2 py-1.5 text-[12px] font-medium text-ok"
            >
              {L.answeredBy}: <bdi dir="ltr">{lastProvider}</bdi>
            </p>
          ) : null}
          <p className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2 text-[12px]">
            <span className="text-soft">{L.model}</span>
            <span className="min-w-0 truncate font-medium text-main" dir="ltr">{status?.model ?? "—"}</span>
          </p>
        </div>

        {statusError ? (
          <div className="rounded-2xl border border-warn/35 bg-warn/[0.12] p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-main">
              <KeyRound className="size-3.5" />
              {statusError === "rate_limited" ? L.statusLimited : L.statusUnknown}
            </p>
            <p className="mt-1.5 max-w-[68ch] text-[12px] leading-relaxed text-muted">
              {statusError === "rate_limited" ? L.statusLimitedBody : L.statusUnknownBody}
            </p>
          </div>
        ) : !checking && !configured ? (
          <div className="rounded-2xl border border-warn/35 bg-warn/[0.12] p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-main">
              <KeyRound className="size-3.5" />
              {L.keyMissing}
            </p>
            <p className="mt-1.5 max-w-[68ch] text-[12px] leading-relaxed text-muted">{L.keyMissingBody}</p>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
