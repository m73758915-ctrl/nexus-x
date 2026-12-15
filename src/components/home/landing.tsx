"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";
import { HeroMark } from "@/components/home/hero-mark";

/**
 * The landing page is a door, not a dashboard: the mark as an object, the
 * name, one line, one way in. Everything else lives on its own page, reached
 * from the menu.
 */
const copy = {
  ar: {
    lead: "أدوات ومحادثة وأكاديمية في مكان واحد هادئ، كل واحدة في صفحتها.",
    primary: "ابدأ الآن",
  },
  en: {
    lead: "Tools, chat and Academy in one quiet place, each on its own page.",
    primary: "Start now",
  },
};

export function Landing() {
  const { lang } = useI18n();
  const L = copy[lang];

  return (
    <section className="nx-hero mx-auto flex w-full max-w-[1240px] flex-col items-center px-4 pb-16 pt-8 text-center sm:px-6 lg:px-8 lg:pt-14">
      <HeroMark />

      <h1 className="nx-hero-title nx-fog mt-6 text-main" style={{ "--i": 1 } as React.CSSProperties}>
        NEXUS X
      </h1>
      <p
        className="nx-fog mt-4 max-w-[36ch] text-[15px] leading-relaxed text-muted sm:text-base"
        style={{ "--i": 2 } as React.CSSProperties}
      >
        {L.lead}
      </p>
      <div className="nx-fog mt-7" style={{ "--i": 3 } as React.CSSProperties}>
        <Link
          prefetch={false}
          href="/start"
          className="nx-primary nx-cta inline-flex items-center rounded-xl px-7 py-3.5 text-[15px] font-semibold"
        >
          {L.primary}
        </Link>
      </div>
    </section>
  );
}
