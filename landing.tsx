"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";
import { HeroMark } from "@/components/home/hero-mark";

/**
 * The landing page is a door, not a dashboard: the mark, the name, one way in.
 * There is no sentence here on purpose — the name is the message, and the space
 * around it is what makes the page read as deliberate rather than unfinished.
 *
 * The heading is the logotype the mark carries; the readable name for a screen
 * reader and for a search engine sits in the heading as text.
 */
export function Landing() {
  const { t } = useI18n();

  return (
    <section className="nx-hero mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1240px] flex-col items-center justify-center px-4 pb-20 pt-4 text-center sm:px-6 lg:px-8">
      <h1 className="sr-only">{t.brand.name} — OFOQ · Beyond Every Limit</h1>

      <div className="nx-fog" style={{ "--i": 0 } as React.CSSProperties}>
        <HeroMark />
      </div>

      <div
        className="nx-fog mt-3 flex flex-col items-center gap-2"
        style={{ "--i": 1 } as React.CSSProperties}
      >
        <p className="nx-ofoq-latin" dir="ltr">
          OFOQ
        </p>
        <p className="nx-ofoq-tag" dir="ltr">
          Beyond Every Limit
        </p>
      </div>

      <div className="nx-fog mt-11" style={{ "--i": 2 } as React.CSSProperties}>
        <Link
          prefetch={false}
          href="/start"
          className="nx-primary nx-cta inline-flex items-center rounded-xl px-8 py-3.5 text-[15px] font-semibold"
        >
          {t.home.ctaPrimary}
        </Link>
      </div>
    </section>
  );
}
