"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers/i18n-provider";
import { HeroMark } from "@/components/home/hero-mark";

/**
 * The landing page is a door, not a dashboard: the mark, the name, one way in.
 * There is no sentence here on purpose — the name is the message, and the space
 * around it is what makes the page read as deliberate rather than unfinished.
 *
 * The mark is his artwork, and the artwork already carries أُفُق, OFOQ and
 * Beyond Every Limit inside it. So the name is set once, by the picture, and
 * not again underneath it. The heading keeps the readable name for a screen
 * reader and for a search engine.
 */
export function Landing() {
  const { t } = useI18n();

  return (
    <section className="nx-hero mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1240px] flex-col items-center justify-center px-4 pb-20 pt-4 text-center sm:px-6 lg:px-8">
      <h1 className="sr-only">{t.brand.name} — OFOQ · Beyond Every Limit</h1>

      {/* No entrance animation on the mark: the picture must be there on the
          first paint, not arrive after a fade. */}
      <HeroMark />

      <div className="nx-fog mt-8 sm:mt-10" style={{ "--i": 2 } as React.CSSProperties}>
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
