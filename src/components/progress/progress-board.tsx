"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useOverview } from "@/lib/dashboard/overview";
import { readUsage, type ToolUsage } from "@/lib/tools/usage";
import { tools, toolTitle } from "@/lib/tools/registry";

/**
 * Progress: one glass panel for the level, then plain rows for the numbers and
 * a short list of the tools used most. No grid of identical cards.
 */
export function ProgressBoard() {
  const { lang, formatNumber } = useI18n();
  const { overview } = useOverview();
  const [usage, setUsage] = useState<ToolUsage[]>([]);

  useEffect(() => { setUsage(readUsage()); }, []);

  const L = lang === "ar"
    ? {
        title: "حصيلتك حتى الآن", lead: "كل رقم هنا من عمل حقيقي في هذا المتصفح.",
        level: "المستوى", points: "نقطة",
        toNext: (n: string, l: string) => `${n} إلى المستوى ${l}`,
        empty: "لا نقاط بعد. أنجز مهمة أو جلسة تركيز أو أتقن بطاقة، وسيظهر الأثر هنا.",
        rowsTitle: "الأرقام", gpa: "المعدل", gpaNote: (n: number) => `من ${formatNumber(n)} مقررات`,
        cards: "بطاقات أُتقنت", cardsNote: (a: number, b: number) => `${formatNumber(a)} من ${formatNumber(b)}`,
        focus: "دقائق التركيز", focusNote: (n: number) => `اليوم ${formatNumber(n)} جلسة`,
        week: "ساعات الجدول", weekNote: (n: number) => `${formatNumber(n)} أسبوعياً`,
        toolsTitle: "الأكثر استخداماً", toolsNote: "افتح أداة مرة واحدة لتظهر هنا.", allTools: "كل الأدوات",
      }
    : {
        title: "What you have built so far", lead: "Every number here comes from real work in this browser.",
        level: "Level", points: "points",
        toNext: (n: string, l: string) => `${n} to level ${l}`,
        empty: "No points yet. Finish a task, a focus session or a mastered card and it shows up here.",
        rowsTitle: "The numbers", gpa: "GPA", gpaNote: (n: number) => `from ${formatNumber(n)} courses`,
        cards: "Cards mastered", cardsNote: (a: number, b: number) => `${formatNumber(a)} of ${formatNumber(b)}`,
        focus: "Focus minutes", focusNote: (n: number) => `${formatNumber(n)} sessions today`,
        week: "Timetable hours", weekNote: (n: number) => `${formatNumber(n)} a week`,
        toolsTitle: "Most used", toolsNote: "Open a tool once and it appears here.", allTools: "All tools",
      };

  const { level, xp, study, loaded } = overview;
  const nextPoints = level.toNext;
  const pct = Math.round(level.progress * 100);

  const rows = [
    { key: "gpa", label: L.gpa, value: study.gpa === null ? "—" : study.gpa.toFixed(2), note: study.gpa === null ? "" : L.gpaNote(study.gpaCourses) },
    { key: "cards", label: L.cards, value: formatNumber(study.cardsKnown), note: L.cardsNote(study.cardsKnown, study.cardsTotal) },
    { key: "focus", label: L.focus, value: formatNumber(study.focusMinutes), note: L.focusNote(study.focusToday) },
    { key: "week", label: L.week, value: formatNumber(Math.round(study.timetableMinutes / 60)), note: L.weekNote(study.timetableSessions) },
  ];

  return (
    <div className="mx-auto w-full max-w-[880px] px-4 pb-10 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      <h1 className="nx-display text-balance text-main">{L.title}</h1>
      <p className="mt-3 max-w-[46ch] text-base leading-relaxed text-muted">{L.lead}</p>

      <section className="nx-glass mt-7 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="nx-label text-soft">{L.level}</p>
            <p className="tabular mt-1 text-5xl font-bold leading-none text-main">{formatNumber(level.level)}</p>
          </div>
          <p className="tabular text-sm font-semibold text-accent">{formatNumber(xp.total)} {L.points}</p>
        </div>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-main/[0.08]">
          <div className="h-full rounded-full bg-gradient-to-r from-accent-3 to-accent" style={{ width: `${pct}%` }} />
        </div>
        {nextPoints > 0 ? <p className="nx-xs mt-2 text-soft">{L.toNext(formatNumber(nextPoints), formatNumber(level.level + 1))}</p> : null}
        {loaded && xp.total === 0 ? <p className="nx-sm mt-3 text-soft">{L.empty}</p> : null}
      </section>

      <section className="mt-9">
        <h2 className="text-lg font-bold text-main">{L.rowsTitle}</h2>
        <dl className="mt-2 divide-y divide-line border-t border-line">
          {rows.map((row) => (
            <div key={row.key} className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-muted">{row.label}</dt>
              <dd className="flex items-baseline gap-2">
                <span className="tabular text-xl font-bold text-main">{row.value}</span>
                {row.note ? <span className="nx-xs text-soft">{row.note}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-9">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-main">{L.toolsTitle}</h2>
          <Link prefetch={false} href="/tools" className="text-xs font-semibold text-accent">{L.allTools}</Link>
        </div>
        {usage.length === 0 ? (
          <p className="nx-sm mt-2 text-soft">{L.toolsNote}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line border-t border-line">
            {usage.slice(0, 6).map((item) => {
              const tool = tools.find((entry) => entry.slug === item.slug);
              if (!tool) return null;
              return (
                <li key={item.slug} className="flex items-baseline justify-between gap-3 py-2.5">
                  <Link prefetch={false} href={`/tools/${item.slug}`} className="text-sm text-main hover:text-accent">
                    {toolTitle(tool, lang)}
                  </Link>
                  <span className="tabular nx-xs text-soft">{formatNumber(item.count)}×</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
