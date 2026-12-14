"use client";

/**
 * The Command Center's one source of truth.
 *
 * Every number on the home screen is read from what the person already saved
 * in this browser: Daily Life tasks, the exam countdown, the Personal Library,
 * the GPA calculator, the Academy deck, the study timetable and the XP ledger.
 * Nothing here invents a value: if a store is empty the panel says so and
 * points at the tool that fills it.
 */
import { useCallback, useEffect, useState } from "react";
import { LIFE_STORAGE_KEY, dayKey, type LifeState } from "@/lib/life/store";
import { ACADEMY_STORAGE_KEY, type Flashcard } from "@/lib/academy/flashcards";
import { listFiles, type VaultFile } from "@/lib/vault/db";
import { readXp, XP_EVENT, levelInfo, type LevelInfo, type XpState } from "@/lib/xp/store";

export const EXAMS_KEY = "nexus-exams-v1";
export const GPA_KEY = "nexus-gpa-v1";
export const TIMETABLE_KEY = "nexus-timetable-v1";

export interface UpcomingExam {
  id: string;
  name: string;
  date: string;
  time: string;
  /** whole days left, floored; 0 means today */
  daysLeft: number;
  hoursLeft: number;
  at: number;
}

export interface StudySnapshot {
  gpa: number | null;
  gpaCourses: number;
  gpaCredits: number;
  cardsKnown: number;
  cardsTotal: number;
  focusToday: number;
  focusMinutes: number;
  timetableMinutes: number;
  timetableSessions: number;
}

export interface Overview {
  loaded: boolean;
  tasksOpen: { id: string; title: string }[];
  tasksDone: number;
  tasksTotal: number;
  exams: UpcomingExam[];
  files: { id: string; name: string; type: string; size: number; addedAt: number }[];
  study: StudySnapshot;
  xp: XpState;
  level: LevelInfo;
}

const EMPTY_STUDY: StudySnapshot = {
  gpa: null,
  gpaCourses: 0,
  gpaCredits: 0,
  cardsKnown: 0,
  cardsTotal: 0,
  focusToday: 0,
  focusMinutes: 0,
  timetableMinutes: 0,
  timetableSessions: 0,
};

const emptyOverview: Overview = {
  loaded: false,
  tasksOpen: [],
  tasksDone: 0,
  tasksTotal: 0,
  exams: [],
  files: [],
  study: EMPTY_STUDY,
  xp: { total: 0, events: [], streakDays: 0, lastDay: null },
  level: levelInfo(0),
};

function parse<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

const DEFAULT_POINTS: Record<string, Record<string, number>> = {
  four: { "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, F: 0 },
  five: { "A+": 5, A: 5, "A-": 4.7, "B+": 4.3, B: 4, "B-": 3.7, "C+": 3.3, C: 3, "C-": 2.7, "D+": 2.3, D: 2, F: 0 },
  hundred: { "A+": 100, A: 95, "A-": 90, "B+": 85, B: 80, "B-": 75, "C+": 70, C: 65, "C-": 60, "D+": 55, D: 50, F: 0 },
};

function readStudy(): StudySnapshot {
  const study: StudySnapshot = { ...EMPTY_STUDY };

  const gpa = parse<{
    preset?: string;
    scale?: Record<string, { letter: string; points: number }[]>;
    courses?: { credits?: string; letter?: string }[];
  }>(GPA_KEY);
  if (gpa && Array.isArray(gpa.courses) && gpa.courses.length > 0) {
    const preset = gpa.preset && gpa.preset in DEFAULT_POINTS ? gpa.preset : "four";
    const rows = gpa.scale?.[preset] ?? [];
    const table: Record<string, number> = { ...DEFAULT_POINTS[preset] };
    for (const row of rows) {
      if (row && typeof row.letter === "string" && typeof row.points === "number") table[row.letter] = row.points;
    }
    let weighted = 0;
    let credits = 0;
    let counted = 0;
    for (const course of gpa.courses) {
      const credit = Number(String(course.credits ?? "").replace(",", "."));
      if (!Number.isFinite(credit) || credit <= 0) continue;
      const points = table[String(course.letter ?? "")] ?? 0;
      weighted += points * credit;
      credits += credit;
      counted += 1;
    }
    if (credits > 0) {
      study.gpa = weighted / credits;
      study.gpaCredits = credits;
      study.gpaCourses = counted;
    }
  }

  const cards = parse<Flashcard[]>(ACADEMY_STORAGE_KEY);
  if (Array.isArray(cards)) {
    study.cardsTotal = cards.length;
    study.cardsKnown = cards.filter((card) => card && card.known).length;
  }

  const life = parse<LifeState>(LIFE_STORAGE_KEY);
  if (life?.focus) {
    study.focusMinutes = typeof life.focus.totalMinutes === "number" ? life.focus.totalMinutes : 0;
    study.focusToday = life.focus.sessions?.[dayKey()] ?? 0;
  }

  const sessions = parse<{ start?: string; end?: string }[]>(TIMETABLE_KEY);
  if (Array.isArray(sessions)) {
    let minutes = 0;
    for (const session of sessions) {
      const [sh, sm] = String(session.start ?? "").split(":").map(Number);
      const [eh, em] = String(session.end ?? "").split(":").map(Number);
      const span = eh * 60 + em - (sh * 60 + sm);
      if (Number.isFinite(span) && span > 0) minutes += span;
    }
    study.timetableMinutes = minutes;
    study.timetableSessions = sessions.length;
  }

  return study;
}

function readExams(): UpcomingExam[] {
  const stored = parse<{ id?: string; name?: string; date?: string; time?: string }[]>(EXAMS_KEY);
  if (!Array.isArray(stored)) return [];
  const now = Date.now();
  const upcoming: UpcomingExam[] = [];
  for (const exam of stored) {
    if (!exam || typeof exam.date !== "string" || !exam.name) continue;
    const at = new Date(`${exam.date}T${exam.time || "09:00"}:00`).getTime();
    if (!Number.isFinite(at) || at < now) continue;
    const ms = at - now;
    upcoming.push({
      id: exam.id ?? `${exam.name}-${exam.date}`,
      name: exam.name,
      date: exam.date,
      time: exam.time || "09:00",
      daysLeft: Math.floor(ms / 86_400_000),
      hoursLeft: Math.floor(ms / 3_600_000),
      at,
    });
  }
  return upcoming.sort((a, b) => a.at - b.at).slice(0, 4);
}

export function useOverview() {
  const [overview, setOverview] = useState<Overview>(emptyOverview);

  const refresh = useCallback(() => {
    const life = parse<LifeState>(LIFE_STORAGE_KEY);
    const tasks = Array.isArray(life?.tasks) ? life!.tasks : [];
    const xp = readXp();

    const next: Overview = {
      loaded: true,
      tasksOpen: tasks.filter((task) => !task.done).slice(0, 6).map((task) => ({ id: task.id, title: task.title })),
      tasksDone: tasks.filter((task) => task.done).length,
      tasksTotal: tasks.length,
      exams: readExams(),
      files: [],
      study: readStudy(),
      xp,
      level: levelInfo(xp.total),
    };
    setOverview(next);

    // The Library lives in IndexedDB, so it arrives a beat later.
    listFiles()
      .then((files: VaultFile[]) => {
        setOverview((current) => ({
          ...current,
          files: files.slice(0, 4).map((file) => ({
            id: file.id,
            name: file.name,
            type: file.type,
            size: file.size,
            addedAt: file.addedAt,
          })),
        }));
      })
      .catch(() => {
        /* no library yet, or storage blocked: the panel shows its empty state */
      });
  }, []);

  useEffect(() => {
    refresh();
    const onXp = () => refresh();
    const onStorage = () => refresh();
    window.addEventListener(XP_EVENT, onXp);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onStorage);
    return () => {
      window.removeEventListener(XP_EVENT, onXp);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onStorage);
    };
  }, [refresh]);

  return { overview, refresh };
}
