"use client";

import { useI18n } from "@/components/providers/i18n-provider";
import { Reveal } from "@/components/ui/reveal";
import { tools } from "@/lib/tools/registry";
import { platformSections } from "@/lib/sections";

export function StatsStrip() {
  const { t } = useI18n();

  const stats = [
    { value: String(tools.length), label: t.home.statTools },
    { value: String(platformSections.length), label: t.home.statSections },
    { value: "2", label: t.home.statLanguages },
    { value: "100%", label: t.home.statLocal },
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
    </section>
  );
}
