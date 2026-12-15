"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";

/**
 * The landing page is a door, not a dashboard: the name, one line, one way in.
 * Everything that used to be stacked here lives on its own page, reached from
 * the menu.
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
    <section className="mx-auto w-full max-w-[1240px] px-4 pb-14 pt-16 sm:px-6 lg:px-8 lg:pt-24">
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
    </section>
  );
}
