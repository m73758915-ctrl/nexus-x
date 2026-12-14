"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    form: "أضف حصة",
    subject: "المادة",
    subjectPlaceholder: "اسم المادة",
    day: "اليوم",
    from: "من",
    to: "إلى",
    add: "أضف",
    empty: "لا حصص بعد. أضف أول حصة للأسبوع.",
    today: "اليوم",
    total: "مجموع ساعات الأسبوع",
    hours: "ساعة",
    minutes: "دقيقة",
    remove: "حذف",
    overlap: "تتقاطع مع حصة أخرى",
    invalid: "أدخل مادة ووقتاً صحيحاً (النهاية بعد البداية).",
    local: "الجدول محفوظ في متصفحك فقط.",
    days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
    lessons: "حصة",
    lessonOne: "حصة",
    hintTitle: "كيف يعمل الجدول",
    hintBody:
      "اكتب اسم المادة، واختر اليوم ووقت البداية والنهاية، ثم اضغط «أضف». تُرتّب الحصص على أيام الأسبوع، ويُحسب مجموع الساعات تلقائياً، ويُنبّهك عند تقاطع حصتين. مثال: «رياضيات — الاثنين، ٤:٠٠ إلى ٥:٠٠ مساءً».",
    hintTry: "املأ المثال",
    hintHide: "إخفاء الشرح",
  },
  en: {
    form: "Add a session",
    subject: "Subject",
    subjectPlaceholder: "Subject name",
    day: "Day",
    from: "From",
    to: "To",
    add: "Add",
    empty: "No sessions yet. Add the first one for the week.",
    today: "Today",
    total: "Weekly total",
    hours: "h",
    minutes: "m",
    remove: "Remove",
    overlap: "Overlaps another session",
    invalid: "Enter a subject and a valid time (end after start).",
    local: "The timetable is saved in this browser only.",
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    lessons: "sessions",
    lessonOne: "session",
    hintTitle: "How the timetable works",
    hintBody:
      "Type the subject, pick the day and the start and end times, then press “Add”. Sessions are laid out across the week, the weekly total is counted for you, and a clash between two sessions is flagged. Example: “Maths — Monday, 4:00 to 5:00 PM”.",
    hintTry: "Fill the example",
    hintHide: "Hide this",
  },
};

interface Session {
  id: string;
  day: number;
  subject: string;
  start: string;
  end: string;
}

const STORAGE_KEY = "nexus-timetable-v1";
const HINT_KEY = "nexus-timetable-hint-v1";

const toMinutes = (value: string) => {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
};

const duration = (session: Session) => {
  const start = toMinutes(session.start);
  const end = toMinutes(session.end);
  if (start === null || end === null || end <= start) return 0;
  return end - start;
};

const overlaps = (a: Session, b: Session) => {
  const aStart = toMinutes(a.start);
  const aEnd = toMinutes(a.end);
  const bStart = toMinutes(b.start);
  const bEnd = toMinutes(b.end);
  if (aStart === null || aEnd === null || bStart === null || bEnd === null) return false;
  return aStart < bEnd && bStart < aEnd;
};

export function StudyTimetableTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [sessions, setSessions] = useState<Session[]>([]);
  const [draft, setDraft] = useState<Session>({ id: "", day: 1, subject: "", start: "16:00", end: "17:00" });
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState<number | null>(null);
  const [hintOpen, setHintOpen] = useState(true);

  useEffect(() => {
    setToday(new Date().getDay());
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Session[];
        if (Array.isArray(parsed)) {
          setSessions(
            parsed.filter((item) => item && typeof item.day === "number" && item.day >= 0 && item.day <= 6),
          );
        }
      }
    } catch {
      /* start fresh */
    }
    try {
      if (window.localStorage.getItem(HINT_KEY) === "0") setHintOpen(false);
    } catch {
      /* keep the hint */
    }
    setLoaded(true);
  }, []);

  const hideHint = () => {
    setHintOpen(false);
    try {
      window.localStorage.setItem(HINT_KEY, "0");
    } catch {
      /* ignore */
    }
  };

  /** Fills the form with a real example so the tool explains itself by working. */
  const fillExample = () => {
    setDraft({
      id: "",
      day: 1,
      subject: lang === "ar" ? "رياضيات" : "Maths",
      start: "16:00",
      end: "17:00",
    });
    setError(null);
  };

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      /* storage blocked: keep working in memory */
    }
  }, [loaded, sessions]);

  const add = () => {
    const start = toMinutes(draft.start);
    const end = toMinutes(draft.end);
    if (!draft.subject.trim() || start === null || end === null || end <= start) {
      setError(L.invalid);
      return;
    }
    setError(null);
    setSessions((current) => [
      ...current,
      {
        ...draft,
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        subject: draft.subject.trim().slice(0, 60),
      },
    ]);
    setDraft((current) => ({ ...current, subject: "" }));
  };

  const totalMinutes = useMemo(
    () => sessions.reduce((sum, session) => sum + duration(session), 0),
    [sessions],
  );

  const byDay = useMemo(
    () =>
      Array.from({ length: 7 }, (_, day) =>
        sessions
          .filter((session) => session.day === day)
          .sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0)),
      ),
    [sessions],
  );

  return (
    <ToolShell slug="study-timetable">
      <div className="grid gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl sm:p-4">
          <p className="text-[12px] font-semibold text-main">{L.form}</p>
          <div className="mt-2 flex flex-col gap-1.5">
            <input
              value={draft.subject}
              onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))}
              placeholder={L.subjectPlaceholder}
              aria-label={L.subject}
              dir="auto"
              className="nx-input py-1.5 text-[12px]"
            />
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] text-soft">{L.day}</span>
              <select
                value={draft.day}
                onChange={(event) => setDraft((current) => ({ ...current, day: Number(event.target.value) }))}
                aria-label={L.day}
                className="nx-input nx-select py-1.5 text-[11.5px]"
              >
                {L.days.map((label, index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-soft">{L.from}</span>
                <input
                  type="time"
                  value={draft.start}
                  onChange={(event) => setDraft((current) => ({ ...current, start: event.target.value }))}
                  aria-label={L.from}
                  className="nx-input py-1.5 text-[11.5px]"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-soft">{L.to}</span>
                <input
                  type="time"
                  value={draft.end}
                  onChange={(event) => setDraft((current) => ({ ...current, end: event.target.value }))}
                  aria-label={L.to}
                  className="nx-input py-1.5 text-[11.5px]"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={add}
              className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-3 py-2 text-[11.5px] font-semibold text-white transition hover:opacity-95"
            >
              <Plus className="size-3.5" />
              {L.add}
            </button>
            {error ? <p className="text-[10.5px] text-danger">{error}</p> : null}
          </div>

          <div className="mt-3 rounded-xl border border-line bg-main/[0.03] px-2.5 py-2">
            <p className="text-[10px] uppercase tracking-wide text-soft">{L.total}</p>
            <p className="tabular mt-0.5 text-[15px] font-semibold text-main">
              {formatNumber(Math.floor(totalMinutes / 60))} {L.hours}
              {totalMinutes % 60 ? ` ${formatNumber(totalMinutes % 60)} ${L.minutes}` : ""}
            </p>
            <p className="tabular mt-0.5 text-[10.5px] text-soft">
              {formatNumber(sessions.length)} {sessions.length === 1 ? L.lessonOne : L.lessons}
            </p>
          </div>
          <p className="mt-3 border-t border-line pt-2 text-[10px] leading-relaxed text-soft">{L.local}</p>
        </div>

        <div className="flex flex-col gap-2">
          {loaded && hintOpen && sessions.length === 0 ? (
            <div className="rounded-2xl border border-accent/35 bg-accent/[0.07] p-3">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border border-accent/40 bg-accent/10 text-accent">
                  <CalendarDays className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-main">{L.hintTitle}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{L.hintBody}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={fillExample}
                      className="rounded-lg border border-accent/40 bg-accent/10 px-2 py-1 text-[10.5px] font-medium text-accent transition hover:opacity-90"
                    >
                      {L.hintTry}
                    </button>
                    <button
                      type="button"
                      onClick={hideHint}
                      className="rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
                    >
                      {L.hintHide}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {!loaded ? null : sessions.length === 0 ? (
            <p className="rounded-2xl border border-line bg-panel py-12 text-center text-[12px] text-soft">{L.empty}</p>
          ) : null}

          {byDay.map((daySessions, day) => {
            if (daySessions.length === 0) return null;
            const isToday = today === day;
            return (
              <section
                key={day}
                className={cn(
                  "rounded-2xl border bg-panel p-3 backdrop-blur-xl",
                  isToday ? "border-accent/50" : "border-line",
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-main/[0.03] text-accent">
                    <CalendarDays className="size-3.5" />
                  </span>
                  <p className="text-[12px] font-semibold text-main">{L.days[day]}</p>
                  {isToday ? (
                    <span className="rounded-md border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[9.5px] text-accent">
                      {L.today}
                    </span>
                  ) : null}
                  <span className="tabular ms-auto text-[10.5px] text-soft">
                    {formatNumber(daySessions.reduce((sum, session) => sum + duration(session), 0) / 60)} {L.hours}
                  </span>
                </div>

                <ul className="mt-2 flex flex-col gap-1">
                  {daySessions.map((session) => {
                    const clash = daySessions.some((other) => other.id !== session.id && overlaps(other, session));
                    return (
                      <li
                        key={session.id}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-2 py-1.5",
                          clash ? "border-warn/40 bg-warn/[0.07]" : "border-line bg-main/[0.02]",
                        )}
                      >
                        <span className="tabular shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[10px] text-muted" dir="ltr">
                          {session.start}–{session.end}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[11.5px] text-main" dir="auto">
                          {session.subject}
                        </span>
                        {clash ? <TriangleAlert className="size-3.5 shrink-0 text-warn" aria-label={L.overlap} /> : null}
                        <button
                          type="button"
                          onClick={() => setSessions((current) => current.filter((item) => item.id !== session.id))}
                          aria-label={L.remove}
                          className="shrink-0 rounded-md p-1 text-soft transition hover:text-danger"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </ToolShell>
  );
}
