"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookOpenCheck,
  CalendarClock,
  Check,
  FileText,
  Flame,
  FolderOpen,
  GraduationCap,
  ImageIcon,
  Layers,
  Plus,
  Target,
  Timer,
} from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { useI18n } from "@/components/providers/i18n-provider";
import { newId, useLifeState } from "@/lib/life/store";
import { useOverview } from "@/lib/dashboard/overview";
import { awardXp } from "@/lib/xp/store";
import { formatBytes } from "@/lib/vault/db";
import { formatGradePoint, splitMinutes } from "@/lib/tools/gpa";
import { readUsage, type ToolUsage } from "@/lib/tools/usage";
import { tools, toolTitle } from "@/lib/tools/registry";
import { arCount, counted } from "@/lib/i18n/plural";
import { dashboardCopy } from "@/lib/i18n/dashboard";
import { cn } from "@/lib/utils/cn";

/** The dial: gold hairlines, teal inner ring, the time at its centre. */
function Dial({ time, date, label }: { time: string; date: string; label: string }) {
  const ticks = Array.from({ length: 24 }, (_, index) => index);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[210px] shrink-0">
      <svg viewBox="0 0 240 240" className="size-full" aria-hidden="true">
        <circle cx="120" cy="120" r="116" fill="none" stroke="var(--nx-line)" strokeWidth="1" />
        <circle cx="120" cy="120" r="96" fill="none" stroke="var(--nx-gold)" strokeOpacity="0.4" strokeWidth="1" />
        <circle cx="120" cy="120" r="72" fill="none" stroke="var(--nx-line)" strokeWidth="1" />
        {ticks.map((tick) => {
          const angle = (tick / 24) * Math.PI * 2 - Math.PI / 2;
          const long = tick % 6 === 0;
          const outer = 116;
          const inner = long ? 104 : 110;
          return (
            <line
              key={tick}
              x1={120 + Math.cos(angle) * inner}
              y1={120 + Math.sin(angle) * inner}
              x2={120 + Math.cos(angle) * outer}
              y2={120 + Math.sin(angle) * outer}
              stroke={long ? "var(--nx-gold)" : "var(--nx-line-strong)"}
              strokeWidth={long ? 1.6 : 1}
              strokeLinecap="round"
            />
          );
        })}
        <circle cx="120" cy="120" r="3" fill="var(--nx-accent)" />
      </svg>

      <div className="absolute inset-0 grid place-items-center px-4 text-center">
        <div>
          <p className="nx-label">{label}</p>
          <p className="tabular mt-1 text-[1.6rem] font-semibold leading-none text-main" dir="ltr">
            {time}
          </p>
          <p className="nx-xs mt-1.5 text-soft">{date}</p>
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  href,
  hrefLabel,
  children,
  index = 0,
  className,
  id,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  hrefLabel?: string;
  children: React.ReactNode;
  index?: number;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn("nx-glass nx-rise flex flex-col p-4", className)}
      style={{ "--i": index } as React.CSSProperties}
    >
      <header className="flex items-center gap-2">
        <Icon className="size-4 shrink-0 text-accent" />
        <h2 className="nx-h3 min-w-0 flex-1 truncate">{title}</h2>
        {href ? (
          <Link prefetch={false}
            href={href}
            className="nx-xs inline-flex shrink-0 items-center gap-1 font-medium text-muted transition hover:text-accent"
          >
            {hrefLabel}
            <span aria-hidden="true" className="rtl:hidden">
              →
            </span>
            <span aria-hidden="true" className="hidden rtl:inline">
              ←
            </span>
          </Link>
        ) : null}
      </header>
      <div className="mt-3 flex-1">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="nx-sm leading-relaxed text-soft">{children}</p>;
}

export function CommandCenter() {
  const { lang, formatNumber } = useI18n();
  const L = dashboardCopy[lang];
  const { overview } = useOverview();
  const { update } = useLifeState();
  const [now, setNow] = useState<Date | null>(null);
  const [draft, setDraft] = useState("");
  const [usage, setUsage] = useState<ToolUsage[]>([]);

  useEffect(() => {
    setUsage(readUsage().slice(0, 4));
  }, []);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const locale = lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en-US";
  const hour = now?.getHours() ?? 9;
  const greeting = hour < 12 ? L.greetings.morning : hour < 17 ? L.greetings.afternoon : L.greetings.evening;
  const time = now
    ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false }).format(now)
    : "--:--";
  const dateLine = now
    ? new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(now)
    : "";

  const shortDate = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return iso;
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(y, m - 1, d));
  };

  const nextExam = overview.exams[0];
  const daysText = (days: number) =>
    days === 0 ? L.examsToday : days === 1 ? L.examsTomorrow : L.examsInDays(days);

  const addTask = () => {
    const value = draft.trim();
    if (!value) return;
    update((current) => ({
      ...current,
      tasks: [{ id: newId(), title: value.slice(0, 200), done: false, createdAt: Date.now() }, ...current.tasks],
    }));
    setDraft("");
  };

  const completeTask = (id: string) => {
    update((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === id ? { ...task, done: true, doneAt: Date.now() } : task,
      ),
    }));
    awardXp("task");
  };

  const week = splitMinutes(overview.study.timetableMinutes);

  const studyTiles = [
    {
      key: "gpa",
      label: L.studyGpa,
      value: formatGradePoint(overview.study.gpa),
      note: L.studyGpaNote(overview.study.gpaCourses),
      href: "/tools/gpa-calculator",
      icon: GraduationCap,
    },
    {
      key: "cards",
      label: L.studyCards,
      value: `${formatNumber(overview.study.cardsKnown)}/${formatNumber(overview.study.cardsTotal)}`,
      note: L.studyCardsNote(overview.study.cardsKnown, overview.study.cardsTotal),
      href: "/academy",
      icon: Layers,
    },
    {
      key: "focus",
      label: L.studyFocus,
      value: formatNumber(overview.study.focusMinutes),
      note: L.studyFocusNote(overview.study.focusToday),
      href: "/life",
      icon: Timer,
    },
    {
      key: "week",
      label: L.studyWeek,
      value: `${formatNumber(week.hours)}${lang === "ar" ? " س" : "h"}`,
      note:
        week.minutes > 0
          ? `${formatNumber(week.minutes)}${lang === "ar" ? " د" : "m"} · ${L.studyWeekNote(overview.study.timetableSessions)}`
          : L.studyWeekNote(overview.study.timetableSessions),
      href: "/tools/study-timetable",
      icon: CalendarClock,
    },
  ];

  const studyEmpty =
    overview.loaded &&
    overview.study.gpa === null &&
    overview.study.cardsTotal === 0 &&
    overview.study.timetableSessions === 0 &&
    overview.study.focusMinutes === 0;

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-2 pt-6 sm:px-6 lg:px-8 lg:pt-9">
      {/* masthead */}
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <LogoMark className="hidden size-7 rounded-xl lg:block" />
            <p className="nx-eyebrow">{L.eyebrow}</p>
            <a href="#nexus-xp" className="nx-chip ms-auto border-gold/30 text-gold lg:hidden">
              <Flame aria-hidden="true" className="size-3.5" />
              {overview.loaded ? `${L.xpTitle}: ${formatNumber(overview.level.level)}` : L.xpTitle}
            </a>
          </div>
          <h1 className="nx-display mt-3 text-balance">
            {greeting}
            <span className="text-soft"> · </span>
            <span className="text-accent">NEXUS X</span>
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="nx-chip border-gold/40 bg-gold/10 text-gold">
              <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
              {L.nextUp}
            </span>
            {overview.loaded && nextExam ? (
              <span className="nx-sm inline-flex items-center gap-1.5 text-muted">
                <span className="font-semibold text-main">{nextExam.name}</span>
                <span className="text-soft">·</span>
                <span className="tabular font-semibold text-accent">{daysText(nextExam.daysLeft)}</span>
              </span>
            ) : (
              <span className="nx-sm text-soft">{overview.loaded ? L.nothingNext : "\u00A0"}</span>
            )}
          </div>
        </div>

        <div className="hidden sm:block">
          <Dial time={time} date={dateLine} label={L.clock} />
        </div>
      </div>

      {/* the grid */}
      <div className="mt-6 grid items-start gap-3 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-3">
          <Panel title={L.tasksTitle} icon={Target} href="/life" hrefLabel={L.tasksLink} index={0}>
            {!overview.loaded ? (
              <div className="h-16" />
            ) : overview.tasksTotal === 0 ? (
              <Empty>{L.tasksEmpty}</Empty>
            ) : (
              <>
                <ul className="flex flex-col gap-1.5">
                  {overview.tasksOpen.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => completeTask(task.id)}
                        className="group flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-start transition hover:bg-main/[0.04]"
                      >
                        <span className="grid size-5 shrink-0 place-items-center rounded-full border border-gold/50 text-transparent transition group-hover:border-accent group-hover:text-accent">
                          <Check className="size-3" strokeWidth={2.5} />
                        </span>
                        <span className="nx-sm min-w-0 flex-1 truncate text-main">{task.title}</span>
                      </button>
                    </li>
                  ))}
                  {overview.tasksOpen.length === 0 ? <li className="nx-sm text-ok">✓ {L.tasksProgress(formatNumber(overview.tasksDone), formatNumber(overview.tasksTotal))}</li> : null}
                </ul>
                <p className="nx-xs mt-2 text-soft">{L.tasksProgress(formatNumber(overview.tasksDone), formatNumber(overview.tasksTotal))}</p>
                <form
                  className="mt-2 flex gap-1.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addTask();
                  }}
                >
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={L.taskAdd}
                    maxLength={200}
                    dir="auto"
                    aria-label={L.taskAdd}
                    className="nx-input"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label={L.taskAdd}
                    className="nx-primary grid size-9 shrink-0 place-items-center rounded-lg disabled:opacity-40"
                  >
                    <Plus className="size-4" strokeWidth={2} />
                  </button>
                </form>
              </>
            )}
          </Panel>

          <Panel title={L.examsTitle} icon={CalendarClock} href="/tools/exam-countdown" hrefLabel={L.examsLink} index={1}>
            {!overview.loaded ? (
              <div className="h-12" />
            ) : overview.exams.length === 0 ? (
              <Empty>{L.examsEmpty}</Empty>
            ) : (
              <ul className="flex flex-col">
                {overview.exams.slice(0, 3).map((exam, index) => (
                  <li
                    key={exam.id}
                    className={cn(
                      "flex items-center gap-3 py-2",
                      index > 0 && "border-t border-line",
                    )}
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-gold/30 bg-gold/[0.06]">
                      <span className="tabular text-[15px] font-semibold leading-none text-gold">
                        {formatNumber(exam.daysLeft)}
                      </span>
                      <span className="mt-0.5 text-[9px] leading-none text-soft">{L.examUnit}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="nx-sm block truncate font-medium text-main">{exam.name}</span>
                      <span className="nx-xs block text-soft">
                        {shortDate(exam.date)} · {exam.time}
                      </span>
                    </span>

                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={L.filesTitle} icon={FolderOpen} href="/vault" hrefLabel={L.filesLink} index={2}>
            {overview.files.length === 0 ? (
              <Empty>{L.filesEmpty}</Empty>
            ) : (
              <ul className="flex flex-col">
                {overview.files.map((file, index) => {
                  const Icon = file.type.startsWith("image/") ? ImageIcon : FileText;
                  return (
                    <li
                      key={file.id}
                      className={cn("flex items-center gap-2.5 py-1.5", index > 0 && "border-t border-line")}
                    >
                      <Icon className="size-3.5 shrink-0 text-soft" />
                      <span className="nx-sm min-w-0 flex-1 truncate text-main" dir="auto">
                        {file.name}
                      </span>
                      <span className="nx-xs tabular shrink-0 text-soft">{formatBytes(file.size)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-3">
          <Panel id="nexus-xp" title={L.xpTitle} icon={Flame} index={0} className="nx-rule-gold scroll-mt-16">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="nx-xs text-soft">{L.xpLevel}</p>
                <p className="tabular text-[2rem] font-semibold leading-none text-main">
                  {formatNumber(overview.level.level)}
                </p>
              </div>
              <div className="text-end">
                <p className="tabular text-sm font-semibold text-gold">
                  {L.xpAmount(overview.xp.total)}
                </p>
                {overview.xp.streakDays > 0 ? (
                  <p className="nx-xs mt-0.5 inline-flex items-center gap-1 text-muted">
                    <Flame className="size-3 text-gold" />
                    {L.xpStreak(overview.xp.streakDays)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-main/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent-3 to-accent"
                style={{ width: `${Math.round(overview.level.progress * 100)}%` }}
              />
            </div>
            <p className="nx-xs mt-1.5 text-soft">
              {L.xpToNext(formatNumber(overview.level.toNext), formatNumber(overview.level.level + 1))}
            </p>

            {overview.xp.events.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-1 border-t border-line pt-2">
                {overview.xp.events.slice(0, 3).map((event) => (
                  <li key={event.id} className="flex items-center justify-between gap-2">
                    <span className="nx-xs truncate text-muted">{L.xpKinds[event.kind]}</span>
                    <span className="nx-xs tabular shrink-0 font-semibold text-accent">+{event.points}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nx-xs mt-3 border-t border-line pt-2 text-soft">{L.xpEmpty}</p>
            )}
            <p className="nx-xs mt-2 text-soft/90">{L.xpHow}</p>
          </Panel>

          <Panel title={L.studyTitle} icon={BookOpenCheck} index={1}>
            {studyEmpty ? (
              <Empty>{L.studyEmpty}</Empty>
            ) : (
              <ul className="grid grid-cols-2 gap-2">
                {studyTiles.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <li key={tile.key}>
                      <Link prefetch={false}
                        href={tile.href}
                        className="group flex h-full flex-col rounded-lg border border-line bg-main/[0.02] p-2.5 transition hover:border-line-strong"
                      >
                        <span className="flex items-center gap-1.5 text-soft">
                          <Icon className="size-3.5" />
                          <span className="nx-xs truncate">{tile.label}</span>
                        </span>
                        <span className="tabular mt-1 text-lg font-semibold leading-none text-main">
                          {tile.value}
                        </span>
                        <span className="nx-xs mt-1 text-soft">{tile.note}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

        </div>
      </div>

      {usage.length > 0 ? (
        <section className="mt-4">
          <p className="nx-label">{L.mostUsed}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {usage.map((row) => {
              const tool = tools.find((item) => item.slug === row.slug);
              if (!tool) return null;
              const Icon = tool.icon;
              return (
                <Link prefetch={false}
                  key={row.slug}
                  href={`/tools/${row.slug}`}
                  className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[12px] text-main transition-colors hover:border-line-strong"
                >
                  <Icon className="size-3.5 text-accent" strokeWidth={1.75} />
                  <span>{toolTitle(tool, lang)}</span>
                  <span className="tabular text-[10.5px] text-soft">{L.mostUsedTimes(formatNumber(row.count))}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <p className="nx-xs mt-4 text-soft">{L.libraryNote}</p>
    </div>
  );
}
