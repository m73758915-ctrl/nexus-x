"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusPill } from "@/components/ui/status-pill";
import { Reveal } from "@/components/ui/reveal";
import { sections, sectionLabel } from "@/lib/sections";
import { tools } from "@/lib/tools/registry";

const pillarKeys = ["ai", "academy", "dev", "tools"] as const;

export function Pillars() {
  const { t, lang } = useI18n();
  const pillars = pillarKeys
    .map((key) => sections.find((section) => section.key === key))
    .filter((section): section is (typeof sections)[number] => Boolean(section));

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeading eyebrow={t.home.pillarsSub} title={t.home.pillarsTitle} />

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {pillars.map((pillar, index) => {
          const Icon = pillar.icon;
          return (
            <Reveal key={pillar.key} delay={index * 0.05}>
              <Link
                href={pillar.href}
                className="group flex h-full flex-col rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl transition duration-300 hover:border-line-strong hover:shadow-[0_24px_60px_-44px_var(--nx-glow)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`grid size-10 place-items-center rounded-xl bg-gradient-to-br ${pillar.accent} text-white shadow-[0_12px_30px_-16px_var(--nx-glow)]`}
                  >
                    <Icon className="size-[18px]" />
                  </span>
                  <StatusPill status={pillar.status} short />
                </div>
                <p className="mt-3 text-sm font-semibold text-main">{sectionLabel(pillar, lang)}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-soft">
                  {lang === "ar" ? pillar.tagAr : pillar.tagEn}
                </p>
                <p className="mt-auto flex items-center gap-1 pt-3 text-[11px] text-muted">
                  {pillar.key === "tools"
                    ? lang === "ar"
                      ? `${tools.length} أدوات تعمل اليوم`
                      : `${tools.length} tools working today`
                    : lang === "ar"
                      ? pillar.phaseAr
                      : pillar.phaseEn}
                  <ArrowUpRight className="size-3 rtl:-scale-x-100" />
                </p>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
