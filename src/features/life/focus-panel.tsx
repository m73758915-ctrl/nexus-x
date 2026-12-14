"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import { dayKey, type LifeState } from "@/lib/life/store";
import { awardXp } from "@/lib/xp/store";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    focus: "تركيز 25 دقيقة",
    break: "راحة 5 دقائق",
    start: "ابدأ",
    pause: "إيقاف مؤقت",
    reset: "تصفير",
    today: "جلسات اليوم",
    total: "إجمالي الدقائق",
    doneNote: "كل جلسة تركيز مكتملة تُحتسب هنا وتُحفظ في متصفحك.",
    idle: "اضغط ابدأ لجلسة تركيز.",
    running: "جارٍ الآن",
    paused: "متوقف مؤقتاً",
    noticeDone: "انتهت جلسة التركيز، وحُسبت 25 دقيقة في متصفحك.",
  },
  en: {
    focus: "Focus 25 min",
    break: "Break 5 min",
    start: "Start",
    pause: "Pause",
    reset: "Reset",
    today: "Sessions today",
    total: "Total minutes",
    doneNote: "Every completed focus session is counted here and stored in your browser.",
    idle: "Press start for a focus session.",
    running: "Running",
    paused: "Paused",
    noticeDone: "Focus session finished, 25 minutes counted in your browser.",
  },
};

type Mode = "focus" | "break";
const DURATION: Record<Mode, number> = { focus: 25 * 60, break: 5 * 60 };

export function FocusPanel({
  state,
  update,
}: {
  state: LifeState;
  update: (updater: (current: LifeState) => LifeState) => void;
}) {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [mode, setMode] = useState<Mode>("focus");
  const [seconds, setSeconds] = useState(DURATION.focus);
  const [running, setRunning] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const counted = useRef(false);

  useEffect(() => {
    if (!running) return;
    tick.current = setInterval(() => {
      setSeconds((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [running]);

  useEffect(() => {
    if (seconds !== 0 || !running) return;
    setRunning(false);
    if (mode === "focus" && !counted.current) {
      counted.current = true;
      const key = dayKey();
      update((current) => ({
        ...current,
        focus: {
          sessions: { ...current.focus.sessions, [key]: (current.focus.sessions[key] ?? 0) + 1 },
          totalMinutes: current.focus.totalMinutes + 25,
        },
      }));
      awardXp("focus");
      notice(L.noticeDone);
    }
  }, [seconds, running, mode, update, L]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setRunning(false);
    setSeconds(DURATION[next]);
    counted.current = false;
  };

  const reset = () => {
    setRunning(false);
    setSeconds(DURATION[mode]);
    counted.current = false;
  };

  const today = state.focus.sessions[dayKey()] ?? 0;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const progress = 1 - seconds / DURATION[mode];

  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
      <div className="rounded-xl border border-line bg-main/[0.02] p-4 text-center">
        <div className="inline-flex rounded-lg border border-line p-0.5">
          {(["focus", "break"] as Mode[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => switchMode(value)}
              aria-pressed={mode === value}
              className={cn(
                "rounded-md px-2.5 py-1 text-[10.5px] font-semibold transition",
                mode === value ? "bg-accent/20 text-main" : "text-soft hover:text-main",
              )}
            >
              {value === "focus" ? L.focus : L.break}
            </button>
          ))}
        </div>

        <p className="tabular mt-4 text-5xl font-semibold text-main" dir="ltr">
          {String(minutes).padStart(2, "0")}:{String(rest).padStart(2, "0")}
        </p>

        <div className="mx-auto mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-main/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-3 to-accent-2 transition-[width] duration-500"
            style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
          />
        </div>

        <p className="mt-2 text-[11px] text-soft">
          {running ? L.running : seconds === DURATION[mode] ? L.idle : L.paused}
        </p>

        <div className="mt-3 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((current) => !current)}
            className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-4 py-2 text-[12.5px] font-semibold transition"
          >
            {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {running ? L.pause : L.start}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[12px] text-muted transition hover:text-main"
          >
            <RotateCcw className="size-3.5" />
            {L.reset}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="rounded-xl border border-line bg-main/[0.02] px-3 py-2.5 text-center">
          <p className="text-[10.5px] text-soft">{L.today}</p>
          <p className="tabular text-xl font-semibold text-main">{formatNumber(today)}</p>
        </div>
        <div className="rounded-xl border border-line bg-main/[0.02] px-3 py-2.5 text-center">
          <p className="text-[10.5px] text-soft">{L.total}</p>
          <p className="tabular text-xl font-semibold text-main">{formatNumber(state.focus.totalMinutes)}</p>
        </div>
        <p className="text-[10px] leading-relaxed text-soft">{L.doneNote}</p>
      </div>
    </div>
  );
}
