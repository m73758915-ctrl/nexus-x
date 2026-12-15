"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";
import { sections } from "@/lib/sections";

/**
 * What "Start now" opens: one glass tile per workspace section, the same set
 * the sidebar lists. A tile is a link to its section, nothing more.
 */
const copy = {
  ar: { title: "الأقسام", lead: "اختر قسماً لتبدأ منه." },
  en: { title: "Sections", lead: "Pick a section to start from." },
};

export function StartIndex() {
  const { lang } = useI18n();
  const L = copy[lang];

  return (
    <div className="mx-auto w-full max-w-[980px] px-4 pb-14 pt-12 sm:px-6 lg:px-8 lg:pt-16">
      <h1 className="nx-display text-main">{L.title}</h1>
      <p className="mt-3 max-w-[40ch] text-base leading-relaxed text-muted">{L.lead}</p>

      <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              prefetch={false}
              key={section.key}
              href={section.href}
              className="nx-glass group flex min-h-[112px] flex-col justify-between gap-4 p-4 transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45"
            >
              <span className="grid size-9 place-items-center rounded-lg border border-line text-accent">
                <Icon className="size-[17px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="text-[14px] font-bold leading-snug text-main transition-colors group-hover:text-accent">
                {lang === "ar" ? section.nameAr : section.nameEn}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
