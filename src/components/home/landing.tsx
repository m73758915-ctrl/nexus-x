"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";
import { sections, type SectionKey } from "@/lib/sections";
import { cn } from "@/lib/utils/cn";

/**
 * The landing page is a door, not a dashboard: the name, one line, one way in,
 * and a strip of the sections it leads to. Everything else lives on its own
 * page, reached from the menu or from the sections page.
 */
const copy = {
  ar: {
    lead: "أدوات ومحادثة وأكاديمية في مكان واحد هادئ، كل واحدة في صفحتها.",
    primary: "ابدأ الآن",
    more: "كل الأقسام",
  },
  en: {
    lead: "Tools, chat and Academy in one quiet place, each on its own page.",
    primary: "Start now",
    more: "All sections",
  },
};

/** Six of the sections, as a glimpse. The full set is one tap away. */
const featured: SectionKey[] = ["tools", "academy", "ai", "life", "progress", "vault"];

export function Landing() {
  const { lang } = useI18n();
  const L = copy[lang];
  const tiles = featured
    .map((key) => sections.find((section) => section.key === key))
    .filter((section): section is (typeof sections)[number] => Boolean(section));

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-[1240px] flex-col px-4 pb-8 pt-12 sm:px-6 lg:px-8 lg:pt-24">
      <div>
        <h1 className="nx-display nx-rise nx-rise-hero text-main" style={{ "--i": 0 } as React.CSSProperties}>
          NEXUS X
        </h1>
        <p
          className="nx-rise nx-rise-hero mt-5 max-w-[40ch] text-base leading-relaxed text-muted sm:text-lg"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          {L.lead}
        </p>
        <div className="nx-rise nx-rise-hero mt-8" style={{ "--i": 2 } as React.CSSProperties}>
          <Link
            prefetch={false}
            href="/start"
            className="nx-primary inline-flex items-center rounded-xl px-6 py-3 text-[15px] font-semibold"
          >
            {L.primary}
          </Link>
        </div>
      </div>

      <div className="mt-auto pt-10">
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {tiles.map((section, index) => {
            const Icon = section.icon;
            return (
              <li
                key={section.key}
                className="nx-rise nx-rise-hero"
                style={{ "--i": 3 + index } as React.CSSProperties}
              >
                <Link
                  prefetch={false}
                  href={section.href}
                  className={cn(
                    "nx-glass group flex h-full min-h-[86px] flex-col justify-between gap-2 p-3 transition-colors",
                    "hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45",
                  )}
                >
                  <Icon className="size-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-[12px] font-semibold leading-tight text-main transition-colors group-hover:text-accent">
                    {lang === "ar" ? section.nameAr : section.nameEn}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 text-end">
          <Link
            prefetch={false}
            href="/start"
            className="text-[12px] font-semibold text-soft transition-colors hover:text-accent"
          >
            {L.more}
          </Link>
        </div>
      </div>
    </section>
  );
}
