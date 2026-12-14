"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusPill } from "@/components/ui/status-pill";
import { Reveal } from "@/components/ui/reveal";
import { platformSections, sectionLabel } from "@/lib/sections";
import { sectionCount } from "@/lib/site/counts";

export function SectionsGrid() {
  const { t, lang } = useI18n();

  return (
    <section id="sections" className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeading eyebrow={t.home.sectionsSub(sectionCount)} title={t.home.sectionsTitle} />

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {platformSections.map((section, index) => {
          const Icon = section.icon;
          return (
            <Reveal key={section.key} delay={Math.min(index * 0.04, 0.2)}>
              <Link
                href={section.href}
                className="group flex h-full flex-col rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl transition duration-300 hover:border-line-strong hover:bg-main/[0.03]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`grid size-9 place-items-center rounded-xl bg-gradient-to-br ${section.accent} text-white`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="tabular text-[10px] font-semibold tracking-[0.18em] text-soft">
                    {section.code}
                  </span>
                </div>
                <p className="mt-3 text-[13px] font-semibold text-main">{sectionLabel(section, lang)}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-soft">
                  {lang === "ar" ? section.tagAr : section.tagEn}
                </p>
                <div className="mt-auto pt-3">
                  <StatusPill status={section.status} short />
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
