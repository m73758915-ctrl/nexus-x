"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { xpDayKey } from "@/lib/xp/store";
import type { SessionRecord } from "@/lib/khulwa/khulwa";
import { cn } from "@/lib/utils/cn";

/**
 * A week and a month of study, as bars.
 *
 * Two honest choices: a day with no session draws nothing at all rather than a
 * smoothed line that pretends it was close, and the scale is the tallest day in
 * the range, so a quiet week is not stretched to look like a busy one. The XP of
 * each day sits above its bar, because minutes and points are two different
 * things and one column cannot show both.
 */

const copy = {
  ar: {
    week: "الأسبوع",
    month: "الشهر",
    minutes: "دقائق الدراسة",
    points: "النقاط",
    total: (minutes: number, points: number) => `${minutes} دقيقة · ${points} نقطة`,
    empty: "ما في بيانات بهذه المدة بعد.",
    none: "لا جلسات",
  },
  en: {
    week: "Week",
    month: "Month",
    minutes: "Study minutes",
    points: "Points",
    total: (minutes: number, points: number) => `${minutes} min · ${points} pts`,
    empty: "Nothing in this range yet.",
    none: "No sessions",
  },
} as const;

interface Bucket {
  key: string;
  date: Date;
  minutes: number;
  points: number;
  sessions: number;
}

function buildBuckets(records: SessionRecord[], days: number): Bucket[] {
  const buckets: Bucket[] = [];
  const today = new Date();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    buckets.push({ key: xpDayKey(date), date, minutes: 0, points: 0, sessions: 0 });
  }
  const index = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const record of records) {
    const bucket = index.get(xpDayKey(new Date(record.at)));
    if (!bucket) continue;
    bucket.minutes += record.minutes || 0;
    bucket.points += record.points || 0;
    bucket.sessions += 1;
  }
  return buckets;
}

export function HistoryChart({ records }: { records: SessionRecord[] }) {
  const { lang, formatNumber } = useI18n();
  const L = copy[lang];
  const [range, setRange] = useState<"week" | "month">("week");
  const days = range === "week" ? 7 : 30;

  const buckets = useMemo(() => buildBuckets(records, days), [records, days]);
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.minutes));
  const totals = buckets.reduce(
    (acc, bucket) => ({ minutes: acc.minutes + bucket.minutes, points: acc.points + bucket.points }),
    { minutes: 0, points: 0 },
  );
  const hasAny = totals.minutes > 0 || totals.points > 0;

  const dayLabel = (date: Date) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-GB", { day: "numeric" }).format(date);
  const weekdayLabel = (date: Date) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-GB", { weekday: "narrow" }).format(date);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label={L.minutes} className="inline-flex gap-1 rounded-lg border border-line bg-main/[0.03] p-0.5">
          {(["week", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={range === value}
              onClick={() => setRange(value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-[12px] font-semibold transition",
                range === value ? "bg-accent/15 text-accent" : "text-muted hover:text-main",
              )}
            >
              {value === "week" ? L.week : L.month}
            </button>
          ))}
        </div>
        <span className="nx-num text-[12px] tabular-nums text-soft">
          {formatNumber(totals.minutes)} {lang === "ar" ? "دقيقة" : "min"} · {formatNumber(totals.points)}{" "}
          {lang === "ar" ? "نقطة" : "pts"}
        </span>
      </div>

      {!hasAny ? (
        <p className="nx-xs text-soft">{L.empty}</p>
      ) : (
        <>
          <div className="relative flex items-end gap-[3px] overflow-hidden" style={{ height: 96 }} role="img" aria-label={L.total(totals.minutes, totals.points)}>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {[0, 1, 2, 3].map((line) => (
                <span key={line} className="h-px w-full bg-[color:var(--nx-line)] opacity-60" />
              ))}
            </span>
            {buckets.map((bucket) => {
              const height = bucket.minutes > 0 ? Math.max(4, Math.round((bucket.minutes / peak) * 78)) : 0;
              return (
                <div key={bucket.key} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5">
                  {bucket.points > 0 ? (
                    <span className="nx-num text-[9px] leading-none tabular-nums text-gold">{formatNumber(bucket.points)}</span>
                  ) : null}
                  <div
                    className={cn("w-full rounded-t-[3px]", bucket.minutes > 0 ? "bg-accent/70" : "")}
                    style={{ height }}
                    title={
                      bucket.sessions > 0
                        ? `${dayLabel(bucket.date)} · ${formatNumber(bucket.minutes)} ${lang === "ar" ? "دقيقة" : "min"} · ${formatNumber(bucket.points)} ${lang === "ar" ? "نقطة" : "pts"}`
                        : `${dayLabel(bucket.date)} · ${L.none}`
                    }
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-[3px] border-t border-line pt-1">
            {buckets.map((bucket, index) => (
              <span key={bucket.key} className="min-w-0 flex-1 text-center text-[9.5px] text-soft">
                {range === "week" ? weekdayLabel(bucket.date) : index % 5 === 0 ? dayLabel(bucket.date) : ""}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-soft">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2 rounded-sm bg-accent/70" aria-hidden="true" />
              {L.minutes}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="nx-num text-[10px] font-semibold text-gold" aria-hidden="true">
                0
              </span>
              {L.points}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
