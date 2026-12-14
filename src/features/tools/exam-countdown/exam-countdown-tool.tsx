"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    title: "مواعيدك",
    name: "الاسم",
    namePlaceholder: "اسم الاختبار أو الموعد",
    date: "التاريخ",
    time: "الوقت",
    note: "ملاحظة (اختياري)",
    notePlaceholder: "قاعة، أستاذ، ما يجب أن تحمله…",
    add: "أضف موعداً",
    empty: "لا مواعيد بعد. أضف أول اختبار.",
    passed: "انتهى",
    soon: "قريب",
    days: "يوم",
    hours: "ساعة",
    minutes: "دقيقة",
    seconds: "ثانية",
    remaining: "المتبقي",
    remove: "حذف",
    missing: "أدخل اسماً وتاريخاً صالحين.",
    local: "المواعيد محفوظة في متصفحك فقط، والعدّاد يعمل بلا اتصال.",
    localTime: "بتوقيت جهازك",
    past: "مواعيد سابقة",
    hintTitle: "كيف يعمل العدّاد",
    hintBody:
      "اكتب اسم الاختبار وتاريخه ووقته، ثم اضغط «أضف موعداً». يظهر العدّاد فوراً، ويبقى محفوظاً في متصفحك حتى بعد إغلاق الصفحة. مثال: «فيزياء ١٠١ — ٢٠ ديسمبر ٢٠٢٦، الساعة ٩:٠٠ صباحاً».",
    hintTry: "املأ المثال",
    hintHide: "إخفاء الشرح",
  },
  en: {
    title: "Your dates",
    name: "Name",
    namePlaceholder: "Exam or deadline name",
    date: "Date",
    time: "Time",
    note: "Note (optional)",
    notePlaceholder: "Room, teacher, what to bring…",
    add: "Add a date",
    empty: "No dates yet. Add the first exam.",
    passed: "Passed",
    soon: "Soon",
    days: "days",
    hours: "hours",
    minutes: "minutes",
    seconds: "seconds",
    remaining: "Remaining",
    remove: "Remove",
    missing: "Enter a name and a valid date.",
    local: "Dates are saved in this browser only, and the countdown runs offline.",
    localTime: "In your device's time zone",
    past: "Past dates",
    hintTitle: "How the countdown works",
    hintBody:
      "Type the exam name, its date and its time, then press “Add a date”. The countdown appears at once and stays saved in this browser after you close the page. Example: “Physics 101 — 20 December 2026, 9:00 AM”.",
    hintTry: "Fill the example",
    hintHide: "Hide this",
  },
};

interface Exam {
  id: string;
  name: string;
  date: string;
  time: string;
  note: string;
}

const STORAGE_KEY = "nexus-exams-v1";
const HINT_KEY = "nexus-exams-hint-v1";

const emptyDraft = (): Exam => ({ id: "", name: "", date: "", time: "09:00", note: "" });

function targetOf(exam: Exam): number | null {
  if (!exam.date) return null;
  const stamp = new Date(`${exam.date}T${exam.time || "00:00"}:00`).getTime();
  return Number.isFinite(stamp) ? stamp : null;
}

export function ExamCountdownTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [exams, setExams] = useState<Exam[]>([]);
  const [draft, setDraft] = useState<Exam>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [loaded, setLoaded] = useState(false);
  const [hintOpen, setHintOpen] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Exam[];
        if (Array.isArray(parsed)) setExams(parsed.filter((exam) => exam && exam.date));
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
    const week = new Date();
    week.setDate(week.getDate() + 7);
    setDraft({
      id: "",
      name: lang === "ar" ? "فيزياء ١٠١" : "Physics 101",
      date: `${week.getFullYear()}-${String(week.getMonth() + 1).padStart(2, "0")}-${String(week.getDate()).padStart(2, "0")}`,
      time: "09:00",
      note: lang === "ar" ? "القاعة ٢" : "Room 2",
    });
    setError(null);
  };

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
    } catch {
      /* storage blocked: keep working in memory */
    }
  }, [loaded, exams]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const add = () => {
    const stamp = targetOf(draft);
    if (!draft.name.trim() || stamp === null) {
      setError(L.missing);
      return;
    }
    setError(null);
    setExams((current) => [
      ...current,
      { ...draft, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: draft.name.trim().slice(0, 80) },
    ]);
    setDraft(emptyDraft());
  };

  const rows = useMemo(() => {
    const withStamp = exams
      .map((exam) => ({ exam, stamp: targetOf(exam) }))
      .filter((row): row is { exam: Exam; stamp: number } => row.stamp !== null)
      .sort((a, b) => a.stamp - b.stamp);
    return {
      upcoming: withStamp.filter((row) => row.stamp > now),
      past: withStamp.filter((row) => row.stamp <= now).reverse(),
    };
  }, [exams, now]);

  const parts = (stamp: number) => {
    const left = Math.max(0, stamp - now);
    return {
      days: Math.floor(left / 86_400_000),
      hours: Math.floor((left % 86_400_000) / 3_600_000),
      minutes: Math.floor((left % 3_600_000) / 60_000),
      seconds: Math.floor((left % 60_000) / 1000),
    };
  };

  return (
    <ToolShell slug="exam-countdown">
      <div className="grid gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl sm:p-4">
          <p className="text-[12px] font-semibold text-main">{L.add}</p>
          <div className="mt-2 flex flex-col gap-1.5">
            <input
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder={L.namePlaceholder}
              aria-label={L.name}
              dir="auto"
              className="nx-input py-1.5 text-[12px]"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-soft">{L.date}</span>
                <input
                  type="date"
                  value={draft.date}
                  onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                  aria-label={L.date}
                  className="nx-input py-1.5 text-[11.5px]"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-soft">{L.time}</span>
                <input
                  type="time"
                  value={draft.time}
                  onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))}
                  aria-label={L.time}
                  className="nx-input py-1.5 text-[11.5px]"
                />
              </label>
            </div>
            <input
              value={draft.note}
              onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
              placeholder={L.notePlaceholder}
              aria-label={L.note}
              dir="auto"
              className="nx-input py-1.5 text-[11.5px]"
            />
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
          <p className="mt-3 border-t border-line pt-2 text-[10px] leading-relaxed text-soft">{L.local}</p>
        </div>

        <div className="flex flex-col gap-2">
          {loaded && hintOpen && exams.length === 0 ? (
            <div className="rounded-2xl border border-accent/35 bg-accent/[0.07] p-3">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border border-accent/40 bg-accent/10 text-accent">
                  <CalendarClock className="size-3.5" />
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

          {!loaded ? null : rows.upcoming.length === 0 && rows.past.length === 0 ? (
            <p className="rounded-2xl border border-line bg-panel py-12 text-center text-[12px] text-soft">{L.empty}</p>
          ) : null}

          {rows.upcoming.map(({ exam, stamp }) => {
            const left = parts(stamp);
            const close = stamp - now < 3 * 86_400_000;
            return (
              <article
                key={exam.id}
                className={cn(
                  "rounded-2xl border bg-panel p-3 backdrop-blur-xl",
                  close ? "border-accent/50" : "border-line",
                )}
              >
                <div className="flex items-start gap-2">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-accent/10 text-accent">
                    <CalendarClock className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-main" dir="auto">
                      {exam.name}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-soft">
                      {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-US", {
                        dateStyle: "full",
                        timeStyle: "short",
                      }).format(new Date(stamp))}{" "}
                      · {L.localTime}
                    </p>
                    {exam.note ? (
                      <p className="mt-1 text-[11px] leading-relaxed text-muted" dir="auto">
                        {exam.note}
                      </p>
                    ) : null}
                  </div>
                  {close ? (
                    <span className="shrink-0 rounded-md border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[9.5px] text-accent">
                      {L.soon}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setExams((current) => current.filter((item) => item.id !== exam.id))}
                    aria-label={L.remove}
                    className="shrink-0 rounded-md p-1 text-soft transition hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <dl className="tabular mt-2 grid grid-cols-4 gap-1.5 border-t border-line pt-2 text-center">
                  {(
                    [
                      ["days", left.days],
                      ["hours", left.hours],
                      ["minutes", left.minutes],
                      ["seconds", left.seconds],
                    ] as const
                  ).map(([key, value]) => (
                    <div key={key} className="rounded-lg border border-line bg-main/[0.02] py-1">
                      <dd className="text-[15px] font-semibold text-main">
                        {key === "days" ? formatNumber(value) : String(value).padStart(2, "0")}
                      </dd>
                      <dt className="text-[9.5px] text-soft">{L[key]}</dt>
                    </div>
                  ))}
                </dl>
              </article>
            );
          })}

          {rows.past.length > 0 ? (
            <div className="rounded-2xl border border-line bg-main/[0.02] p-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-soft">{L.past}</p>
              <ul className="mt-1.5 flex flex-col gap-1">
                {rows.past.map(({ exam, stamp }) => (
                  <li key={exam.id} className="flex items-center gap-2 text-[11.5px]">
                    <span className="min-w-0 flex-1 truncate text-muted" dir="auto">
                      {exam.name}
                    </span>
                    <span className="tabular shrink-0 text-[10.5px] text-soft">
                      {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-US", {
                        dateStyle: "medium",
                      }).format(new Date(stamp))}
                    </span>
                    <span className="shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[9.5px] text-soft">
                      {L.passed}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExams((current) => current.filter((item) => item.id !== exam.id))}
                      aria-label={L.remove}
                      className="shrink-0 rounded-md p-1 text-soft transition hover:text-danger"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </ToolShell>
  );
}
