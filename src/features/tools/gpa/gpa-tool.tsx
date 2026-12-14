"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { noticeStorageFailed } from "@/lib/ui/notice";
import { ToolShell } from "@/components/ui/tool-shell";
import { formatGradePoint } from "@/lib/tools/gpa";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    courses: "المواد",
    course: "المادة",
    coursePlaceholder: "اسم المادة (اختياري)",
    grade: "التقدير",
    credits: "الساعات",
    add: "أضف مادة",
    reset: "إعادة الضبط",
    scale: "سلّم التقديرات",
    scaleHint: "عدّل قيمة أي تقدير، ويُحسب المعدل بها فوراً.",
    result: "المعدل التراكمي",
    creditsTotal: "مجموع الساعات",
    coursesCount: "عدد المواد",
    empty: "أضف مادة واحدة على الأقل.",
    invalid: "أدخل ساعات أكبر من صفر.",
    saved: "محفوظ في متصفحك فقط.",
    presets: { four: "من 4.0", five: "من 5.0", hundred: "من 100" },
    letter: "التقدير",
    points: "القيمة",
    remove: "حذف",
    weighted: "المعدل المرجّح بالساعات",
    simple: "بدون ترجيح",
  },
  en: {
    courses: "Courses",
    course: "Course",
    coursePlaceholder: "Course name (optional)",
    grade: "Grade",
    credits: "Credits",
    add: "Add a course",
    reset: "Reset",
    scale: "Grade scale",
    scaleHint: "Change any grade's value and the GPA follows immediately.",
    result: "GPA",
    creditsTotal: "Total credits",
    coursesCount: "Courses",
    empty: "Add at least one course.",
    invalid: "Enter credits greater than zero.",
    saved: "Saved in this browser only.",
    presets: { four: "Out of 4.0", five: "Out of 5.0", hundred: "Out of 100" },
    letter: "Grade",
    points: "Value",
    remove: "Remove",
    weighted: "Credit-weighted average",
    simple: "Unweighted",
  },
};

type Preset = "four" | "five" | "hundred";

const SCALES: Record<Preset, { letter: string; points: number }[]> = {
  four: [
    { letter: "A+", points: 4 },
    { letter: "A", points: 4 },
    { letter: "A-", points: 3.7 },
    { letter: "B+", points: 3.3 },
    { letter: "B", points: 3 },
    { letter: "B-", points: 2.7 },
    { letter: "C+", points: 2.3 },
    { letter: "C", points: 2 },
    { letter: "C-", points: 1.7 },
    { letter: "D+", points: 1.3 },
    { letter: "D", points: 1 },
    { letter: "F", points: 0 },
  ],
  five: [
    { letter: "A+", points: 5 },
    { letter: "A", points: 4.75 },
    { letter: "A-", points: 4.5 },
    { letter: "B+", points: 4 },
    { letter: "B", points: 3.75 },
    { letter: "B-", points: 3.5 },
    { letter: "C+", points: 3 },
    { letter: "C", points: 2.75 },
    { letter: "C-", points: 2.5 },
    { letter: "D+", points: 2 },
    { letter: "D", points: 1.5 },
    { letter: "F", points: 0 },
  ],
  hundred: [
    { letter: "A+", points: 97 },
    { letter: "A", points: 93 },
    { letter: "A-", points: 90 },
    { letter: "B+", points: 87 },
    { letter: "B", points: 83 },
    { letter: "B-", points: 80 },
    { letter: "C+", points: 77 },
    { letter: "C", points: 73 },
    { letter: "C-", points: 70 },
    { letter: "D+", points: 67 },
    { letter: "D", points: 60 },
    { letter: "F", points: 0 },
  ],
};

interface Course {
  id: string;
  name: string;
  letter: string;
  credits: string;
}

const STORAGE_KEY = "nexus-gpa-v1";

const newCourse = (): Course => ({
  id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  name: "",
  letter: "A",
  credits: "3",
});

export function GpaTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [preset, setPreset] = useState<Preset>("four");
  const [scale, setScale] = useState<Record<Preset, { letter: string; points: number }[]>>(SCALES);
  // No course rows to start with: a prefilled A+ read as the student's own
  // result. The GPA stays "—" until they add their own courses.
  const [courses, setCourses] = useState<Course[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          preset?: Preset;
          scale?: Record<Preset, { letter: string; points: number }[]>;
          courses?: Course[];
        };
        if (parsed.preset && parsed.preset in SCALES) setPreset(parsed.preset);
        if (parsed.scale) setScale((current) => ({ ...current, ...parsed.scale }));
        if (Array.isArray(parsed.courses) && parsed.courses.length > 0) setCourses(parsed.courses);
      }
    } catch {
      /* start fresh */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset, scale, courses }));
    } catch {
      /* storage blocked: keep working in memory, but say so once */
      noticeStorageFailed();
    }
  }, [loaded, preset, scale, courses]);

  const table = scale[preset];

  const totals = useMemo(() => {
    let weighted = 0;
    let credits = 0;
    let counted = 0;
    let simple = 0;
    for (const course of courses) {
      const credit = Number(course.credits.replace(",", "."));
      if (!Number.isFinite(credit) || credit <= 0) continue;
      const points = table.find((row) => row.letter === course.letter)?.points ?? 0;
      weighted += points * credit;
      simple += points;
      credits += credit;
      counted += 1;
    }
    return {
      gpa: credits > 0 ? weighted / credits : null,
      simple: counted > 0 ? simple / counted : null,
      credits,
      counted,
    };
  }, [courses, table]);

  const patch = (id: string, changes: Partial<Course>) =>
    setCourses((current) => current.map((course) => (course.id === id ? { ...course, ...changes } : course)));

  const setPoints = (letter: string, value: string) => {
    const numeric = Number(value.replace(",", "."));
    setScale((current) => ({
      ...current,
      [preset]: current[preset].map((row) =>
        row.letter === letter ? { ...row, points: Number.isFinite(numeric) ? numeric : 0 } : row,
      ),
    }));
  };

  const max = preset === "hundred" ? 100 : preset === "five" ? 5 : 4;

  return (
    <ToolShell slug="gpa-calculator">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[12px] font-semibold text-main">{L.courses}</p>
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
              {(["four", "five", "hundred"] as Preset[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPreset(value)}
                  aria-pressed={preset === value}
                  className={cn(
                    "rounded-lg px-2 py-1 text-[10.5px] font-medium transition",
                    preset === value ? "bg-accent/20 text-main" : "text-muted hover:text-main",
                  )}
                >
                  {L.presets[value]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCourses([])}
              className="ms-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
            >
              <RotateCcw className="size-3" />
              {L.reset}
            </button>
          </div>

          {courses.length === 0 ? (
            <p className="mt-2.5 rounded-xl border border-dashed border-line-strong bg-main/[0.02] px-3 py-4 text-center text-[11.5px] leading-relaxed text-soft">
              {L.empty}
            </p>
          ) : null}

          <ul className="mt-2.5 flex flex-col gap-1.5">
            {courses.map((course, index) => (
              <li
                key={course.id}
                className="grid grid-cols-[minmax(0,1fr)_86px_72px_28px] items-center gap-1.5 rounded-xl border border-line bg-main/[0.02] px-2 py-1.5"
              >
                <input
                  value={course.name}
                  onChange={(event) => patch(course.id, { name: event.target.value })}
                  placeholder={`${L.course} ${formatNumber(index + 1)}`}
                  dir="auto"
                  aria-label={L.coursePlaceholder}
                  className="nx-input min-w-0 py-1 text-[11.5px]"
                />
                <select
                  value={course.letter}
                  onChange={(event) => patch(course.id, { letter: event.target.value })}
                  aria-label={L.grade}
                  className="nx-input nx-select py-1 text-[11.5px]"
                >
                  {table.map((row) => (
                    <option key={row.letter} value={row.letter}>
                      {row.letter}
                    </option>
                  ))}
                </select>
                <input
                  value={course.credits}
                  onChange={(event) => patch(course.id, { credits: event.target.value })}
                  inputMode="decimal"
                  aria-label={L.credits}
                  dir="ltr"
                  className="nx-input py-1 text-center text-[11.5px]"
                />
                <button
                  type="button"
                  onClick={() => setCourses((current) => current.filter((item) => item.id !== course.id))}
                  aria-label={L.remove}
                  className="rounded-md p-1 text-soft transition hover:text-danger"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setCourses((current) => [...current, newCourse()])}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-[11.5px] font-medium text-muted transition hover:border-line-strong hover:text-main"
          >
            <Plus className="size-3.5" />
            {L.add}
          </button>

          <div className="mt-3 rounded-xl border border-line bg-main/[0.03] p-3">
            <p className="text-[11px] font-semibold text-muted">{L.scale}</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-soft">{L.scaleHint}</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {table.map((row) => (
                <label
                  key={row.letter}
                  className="flex items-center gap-1.5 rounded-lg border border-line bg-main/[0.02] px-2 py-1"
                >
                  <span className="tabular w-7 shrink-0 text-[11px] font-semibold text-main">{row.letter}</span>
                  <input
                    value={String(row.points)}
                    onChange={(event) => setPoints(row.letter, event.target.value)}
                    inputMode="decimal"
                    dir="ltr"
                    aria-label={`${row.letter} ${L.points}`}
                    className="w-full min-w-0 bg-transparent text-center text-[11px] text-muted outline-none"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-line bg-panel p-4 text-center backdrop-blur-xl">
            <p className="text-[10.5px] uppercase tracking-wide text-soft">{L.result}</p>
            <p className="tabular mt-1 text-4xl font-semibold text-main">
              {formatGradePoint(totals.gpa)}
            </p>
            <p className="mt-1 text-[10.5px] text-soft">
              {L.weighted} · {preset === "hundred" ? L.presets.hundred : preset === "five" ? L.presets.five : L.presets.four}
            </p>
            {totals.gpa !== null && totals.gpa > max ? (
              <p className="mt-1 text-[10.5px] text-warn">
                {lang === "ar" ? `أعلى من ${max}؟ راجع قيم السلّم.` : `Above ${max}? Check your scale values.`}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <dl className="flex flex-col gap-1.5 text-[11.5px]">
              <div className="flex items-center justify-between">
                <dt className="text-soft">{L.creditsTotal}</dt>
                <dd className="tabular font-medium text-main">{formatNumber(totals.credits)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-soft">{L.coursesCount}</dt>
                <dd className="tabular font-medium text-main">{formatNumber(totals.counted)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-soft">{L.simple}</dt>
                <dd className="tabular font-medium text-main">
                  {formatGradePoint(totals.simple)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 border-t border-line pt-2 text-[10px] leading-relaxed text-soft">
              {totals.counted === 0 ? L.empty : L.saved}
            </p>
          </div>
        </div>
      </div>
    </ToolShell>
  );
}
