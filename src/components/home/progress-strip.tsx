"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useAccount } from "@/lib/account/auth-provider";
import { SYNC_EVENT } from "@/lib/account/sync";
import { ACADEMY_STORAGE_KEY, type Flashcard } from "@/lib/academy/flashcards";
import { readExamRuns } from "@/lib/academy/exam";
import { readUsage } from "@/lib/tools/usage";
import { languageCount, sectionCount, toolCount } from "@/lib/site/counts";
import { levelInfo, readXp, XP_EVENT } from "@/lib/xp/store";

/**
 * Real numbers, in one strip under the door.
 *
 * Two kinds, both counted rather than typed. The site's own figures come from
 * the same registries the pages render from, so a new tool appears here the day
 * it ships. The person's figures come from the stores that already hold their
 * work in this browser — points, level, streak, cards, exams, tools they
 * opened. A number that has no source is not shown: an empty account reads as
 * zero, not as a guess.
 */
export function ProgressStrip() {
  const { t, formatNumber } = useI18n();
  const S = t.home.stats;
  const { configured, user } = useAccount();

  const [progress, setProgress] = useState({
    xp: 0,
    level: 1,
    streak: 0,
    cardsKnown: 0,
    cardsTotal: 0,
    exams: 0,
    toolsUsed: 0,
  });

  useEffect(() => {
    const read = () => {
      const xp = readXp();
      const level = levelInfo(xp.total);

      let cardsKnown = 0;
      let cardsTotal = 0;
      try {
        const raw = window.localStorage.getItem(ACADEMY_STORAGE_KEY);
        const cards = raw ? (JSON.parse(raw) as Flashcard[]) : [];
        if (Array.isArray(cards)) {
          cardsTotal = cards.length;
          cardsKnown = cards.filter((card) => card && card.known).length;
        }
      } catch {
        /* storage blocked: zeros, which is what this browser holds */
      }

      setProgress({
        xp: xp.total,
        level: level.level,
        streak: xp.streakDays,
        cardsKnown,
        cardsTotal,
        exams: readExamRuns().length,
        toolsUsed: readUsage().length,
      });
    };

    read();
    window.addEventListener(XP_EVENT, read);
    window.addEventListener(SYNC_EVENT, read);
    return () => {
      window.removeEventListener(XP_EVENT, read);
      window.removeEventListener(SYNC_EVENT, read);
    };
  }, []);

  // `pair` marks a value that reads left-to-right ("3 / 13"): on an Arabic
  // page the bidi algorithm would otherwise show the two numbers swapped.
  const cells: { label: string; value: string; pair?: boolean }[] = [
    { label: S.xp, value: formatNumber(progress.xp) },
    { label: S.level, value: formatNumber(progress.level) },
    { label: S.streak, value: formatNumber(progress.streak) },
    {
      label: S.cards,
      value: `${formatNumber(progress.cardsKnown)} / ${formatNumber(progress.cardsTotal)}`,
      pair: true,
    },
    { label: S.exams, value: formatNumber(progress.exams) },
    { label: S.toolsUsed, value: `${formatNumber(progress.toolsUsed)} / ${formatNumber(toolCount)}`, pair: true },
  ];

  const site: { label: string; value: string }[] = [
    { label: S.toolsLive, value: formatNumber(toolCount) },
    { label: S.sections, value: formatNumber(sectionCount) },
    { label: S.languages, value: formatNumber(languageCount) },
  ];

  return (
    <section aria-label={S.progressTitle} className="mx-auto w-full max-w-[1240px] px-4 pb-16 sm:px-6 lg:px-8">
      <div className="nx-glass rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="nx-label text-soft">{S.progressTitle}</h2>
          <p className="nx-xs text-soft">{S.progressNote}</p>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {cells.map((cell) => (
            <div
              key={cell.label}
              className="flex flex-col-reverse rounded-2xl border border-line bg-main/[0.02] px-3 py-2.5"
            >
              <dt className="nx-xs mt-0.5 text-soft">{cell.label}</dt>
              <dd className="text-[20px] font-semibold leading-tight text-main">
                {cell.pair ? <span dir="ltr">{cell.value}</span> : cell.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-4">
          <h2 className="nx-label text-soft">{S.siteTitle}</h2>
          {configured ? (
            user ? (
              <p className="nx-xs inline-flex items-center gap-1.5 text-soft">
                <Check className="size-3 text-accent" strokeWidth={2.5} />
                {S.savedInAccount}
              </p>
            ) : (
              <Link prefetch={false} href="/account" className="nx-xs text-accent underline-offset-4 hover:underline">
                {S.signIn}
              </Link>
            )
          ) : null}
        </div>

        <dl className="mt-2 grid grid-cols-3 gap-2.5">
          {site.map((cell) => (
            <div key={cell.label} className="flex flex-col-reverse">
              <dt className="nx-xs text-soft">{cell.label}</dt>
              <dd className="text-[15px] font-semibold leading-tight text-main">{cell.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
