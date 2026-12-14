"use client";

import { Check } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Reveal } from "@/components/ui/reveal";
import { tools } from "@/lib/tools/registry";

export function StatusCard() {
  const { t, lang } = useI18n();

  const live = [
    lang === "ar"
      ? `${tools.length} أدوات تعمل كلها داخل المتصفح`
      : `${tools.length} tools, all running inside the browser`,
    lang === "ar" ? "واجهة عربية وإنجليزية مع اتجاه صحيح" : "Arabic and English with correct direction",
    lang === "ar" ? "وضع داكن وفاتح، وحفظ للاختيار" : "Dark and light themes, remembered",
    lang === "ar" ? "تطبيق قابل للتثبيت على الهاتف والكمبيوتر" : "Installable on phone and desktop",
  ];

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <Reveal>
        <div className="rounded-3xl border border-line bg-panel p-5 backdrop-blur-xl sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-main">{t.home.statusTitle}</h2>
            <p className="text-[11.5px] text-soft">{t.home.statusNote}</p>
          </div>

          <div className="mt-4 grid gap-5">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ok">
                <span className="size-1.5 rounded-full bg-ok" />
                {t.home.statusLiveTitle}
              </p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {live.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-ok" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

          </div>
        </div>
      </Reveal>
    </section>
  );
}
