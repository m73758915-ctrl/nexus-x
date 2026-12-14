"use client";

import { Check, MinusCircle } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

const text = {
  ar: {
    liveTitle: "ما يعمل الآن في NEXUS AI",
    live: [
      "محادثة حقيقية مع موديل Gemini، والرد يظهر أثناء توليده لا بعده.",
      "عربي وإنجليزي، والرد بلغة سؤالك.",
      "إيقاف التوليد، نسخ أي رد، ومحادثة جديدة.",
      "المفتاح يبقى على الخادم فقط: لا يصل إلى المتصفح ولا إلى المستودع.",
      "رسائل خطأ صريحة: مفتاح ناقص، مفتاح مرفوض، تجاوز الحد، انقطاع الشبكة.",
    ],
    missingTitle: "ما ليس موجوداً بعد، ولماذا",
    missing: [
      "حفظ المحادثات وسجلها — يحتاج حسابات وقاعدة بيانات (المرحلة 5).",
      "رفع ملفات PDF وWord وتحليلها — يحتاج تخزين ملفات ومعالجة على الخادم (المرحلة 5).",
      "اختيار الموديل أو المزوّد من الواجهة — القرار الآن مزوّد واحد (Gemini) عمداً.",
      "حصص استخدام لكل مستخدم — تحتاج حسابات وحدوداً على الخادم (المرحلة 5).",
    ],
  },
  en: {
    liveTitle: "What works in NEXUS AI today",
    live: [
      "A real conversation with a Gemini model, streamed while it is generated.",
      "Arabic and English; it answers in the language you wrote in.",
      "Stop generation, copy any reply, start a new chat.",
      "The key stays on the server: never in the browser, never in the repository.",
      "Plain error states: no key, rejected key, rate limit, dropped connection.",
    ],
    missingTitle: "What is not built yet, and why",
    missing: [
      "Saved conversations and history — needs accounts and a database (phase 5).",
      "PDF and Word upload and analysis — needs file storage and server processing (phase 5).",
      "Model or provider switching in the UI — one provider (Gemini) on purpose for now.",
      "Per-user usage limits — needs accounts and server-side quotas (phase 5).",
    ],
  },
};

export function AiScope() {
  const { lang } = useI18n();
  const L = text[lang];

  return (
    <section className="mt-6 grid gap-3 sm:grid-cols-2">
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

      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">
          <span className="size-1.5 rounded-full bg-soft/60" />
          {L.missingTitle}
        </p>
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {L.missing.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-soft">
              <MinusCircle className="mt-0.5 size-3.5 shrink-0 text-soft" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
