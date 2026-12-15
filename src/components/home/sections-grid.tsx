"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { platformSections, sectionLabel } from "@/lib/sections";
import { sectionCount } from "@/lib/site/counts";

export function SectionsGrid() {
  const { t, lang } = useI18n();

  return (
    <section id="sections" className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeading eyebrow={t.home.sectionsSub(sectionCount)} title={t.home.sectionsTitle} />

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {platformSections.map((section, index) => {
          const Icon = section.icon;
          return (
            <Reveal key={section.key} delay={Math.min(index * 2, 16)}>
              <Link prefetch={false}
                href={section.href}
                className="group flex h-full flex-col rounded-xl border border-line bg-panel p-3.5 transition-colors hover:border-line-strong hover:bg-main/[0.03]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-8 place-items-center rounded-lg border border-line text-accent">
                    <Icon className="size-4" strokeWidth={1.75} />
                  </span>
                  <span className="tabular text-[10px] font-semibold tracking-[0.2em] text-gold/80">
                    {section.code}
                  </span>
                </div>
                <p className="nx-sm mt-2.5 flex items-center gap-1 font-semibold text-main">
                  {sectionLabel(section, lang)}
                  <ArrowUpRight className="size-3 text-soft transition group-hover:text-accent rtl:-scale-x-100" />
                </p>
                <p className="nx-xs mt-0.5 leading-relaxed text-soft">
                  {lang === "ar" ? section.tagAr : section.tagEn}
                </p>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
