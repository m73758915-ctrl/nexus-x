"use client";

import { Check, MinusCircle } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

const text = {
  ar: {
    liveTitle: "ما يعمل الآن في NEXUS AI",
    live: [
      "محادثة مع أكثر من موديل عند توفّرها. الرد قد يظهر تدريجياً بحسب المزوّد.",
      "عربي وإنجليزي، والرد بلغة سؤالك.",
      "إيقاف التوليد، نسخ أي رد، ومحادثة جديدة.",
      "المفتاح يبقى على الخادم فقط: لا يصل إلى المتصفح ولا إلى المستودع.",
      "رسائل خطأ صريحة: مفتاح ناقص، مفتاح مرفوض، تجاوز الحد، انقطاع الشبكة.",
    ],
  },
  en: {
    liveTitle: "What works in NEXUS AI today",
    live: [
      "Chat with a choice of available models. Replies may appear as they are generated.",
      "Arabic and English; it answers in the language you wrote in.",
      "Stop generation, copy any reply, start a new chat.",
      "The key stays on the server: never in the browser, never in the repository.",
      "Plain error states: no key, rejected key, rate limit, dropped connection.",
    ],
  },
};

export function AiScope() {
  const { lang } = useI18n();
  const L = text[lang];

  return (
    <section className="mt-6 grid gap-3">
      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ok">
          <span className="size-1.5 rounded-full bg-ok" />
          {L.liveTitle}
        </p>
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {L.live.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
              <Check className="mt-0.5 size-3.5 shrink-0 text-ok" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
