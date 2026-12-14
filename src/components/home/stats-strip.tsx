"use client";

import { useI18n } from "@/components/providers/i18n-provider";
import { Reveal } from "@/components/ui/reveal";
import { toolCount, sectionCount, languageCount } from "@/lib/site/counts";

export function StatsStrip() {
  const { t, formatNumber } = useI18n();

  // Every number here is counted, and every noun agrees with its own number.
  // The fourth tile used to claim "100% of tool processing stays on your device";
  // two features do send data to Gemini, so it now states something true.
  const stats = [
    { value: formatNumber(toolCount), label: t.home.statTools(toolCount) },
    { value: formatNumber(sectionCount), label: t.home.statSections(sectionCount) },
    { value: formatNumber(languageCount), label: t.home.statLanguages(languageCount) },
    { value: formatNumber(0), label: t.home.statAccounts },
  ];

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <Reveal>
        <div className="grid grid-cols-2 divide-line rounded-2xl border border-line bg-panel backdrop-blur-xl sm:grid-cols-4 sm:divide-x rtl:sm:divide-x-reverse">
          {stats.map((stat) => (
            <div key={stat.label} className="px-4 py-5 text-center">
              <p className="tabular text-2xl font-semibold text-main" dir="ltr">
                {stat.value}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-soft">{stat.label}</p>
            </div>
          ))}
        </div>
      </Reveal>
      <p className="mt-2.5 text-center text-[11px] leading-relaxed text-soft">{t.home.worksToday}</p>
    </section>
  );
}
