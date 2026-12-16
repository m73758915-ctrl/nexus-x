"use client";

/**
 * Generated exams.
 *
 * A paper is built on the server from the material the person already pasted or
 * uploaded (see /api/ai/exam), because the model key never reaches the browser.
 * Everything after that — the answers, the score, the record of what they
 * finished — is worked out and kept in this browser, the same way the Academy
 * keeps its cards. Nothing is sent anywhere and nothing is stored on a server.
 */

/** The finished-exam record. Not the same key as the exam countdown tool. */
export const EXAM_RUNS_KEY = "nexus-exam-runs-v1";
const RUN_LIMIT = 40;

export interface ExamQuestion {
  /** The question. Math arrives as `$...$` and is drawn by the site's renderer. */
  q: string;
  /** Four choices, one of them right. */
  options: string[];
  /** Index into `options`. */
  correct: number;
  /** One line on why that answer is right, taken from the material. */
  why: string;
}

export interface ExamPaper {
  id: string;
  title: string;
  questions: ExamQuestion[];
  createdAt: number;
}

export interface ExamRun {
  /** The paper this run belongs to, so a retake is recognised as the same exam. */
  id: string;
  title: string;
  at: number;
  total: number;
  correct: number;
  /** The XP this exam actually added. Points are counted once per paper. */
  points: number;
}

export function paperId(now = Date.now()): string {
  return `x${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** What an exam pays: 10 XP for each right answer, and the bonuses the site promises. */
export const XP_PER_CORRECT = 10;
export const XP_PASS_BONUS = 50;
/** The share that counts as passing. */
export const PASS_SHARE = 50;
/** The share that earns the silver badge and doubles that attempt. */
export const SILVER_SHARE = 80;
/** Days in a row that earn the continuity badge. */
export const STREAK_BADGE_DAYS = 7;

export interface ExamScore {
  correct: number;
  total: number;
  percent: number;
  /** Points for the right answers alone. */
  base: number;
  /** The bonus for passing. */
  bonus: number;
  /** 2 once the attempt reaches silver. */
  multiplier: number;
  /** What the attempt is worth in total. */
  points: number;
  passed: boolean;
  silver: boolean;
  perfect: boolean;
}

export function scoreExam(correct: number, total: number): ExamScore {
  const safeTotal = Math.max(0, total);
  const safeCorrect = Math.min(Math.max(0, correct), safeTotal);
  const percent = safeTotal > 0 ? Math.round((safeCorrect / safeTotal) * 100) : 0;
  const base = safeCorrect * XP_PER_CORRECT;
  const bonus = percent >= PASS_SHARE ? XP_PASS_BONUS : 0;
  const multiplier = percent >= SILVER_SHARE ? 2 : 1;
  return {
    correct: safeCorrect,
    total: safeTotal,
    percent,
    base,
    bonus,
    multiplier,
    points: (base + bonus) * multiplier,
    passed: percent >= PASS_SHARE,
    silver: percent >= SILVER_SHARE,
    perfect: safeTotal > 0 && safeCorrect === safeTotal,
  };
}

export interface ExamResult {
  correct: number;
  total: number;
  percent: number;
  /** Indexes of the questions answered wrongly. */
  wrong: number[];
}

export function gradeExam(paper: ExamPaper, answers: number[]): ExamResult {
  let correct = 0;
  const wrong: number[] = [];
  paper.questions.forEach((question, index) => {
    if (answers[index] === question.correct) correct += 1;
    else wrong.push(index);
  });
  const total = paper.questions.length;
  return { correct, total, percent: total > 0 ? Math.round((correct / total) * 100) : 0, wrong };
}

/** True when every question has an answer. */
export function isComplete(paper: ExamPaper, answers: number[]): boolean {
  return paper.questions.every((_, index) => Number.isInteger(answers[index]) && answers[index] >= 0);
}

function parseRun(value: unknown): ExamRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<ExamRun>;
  if (typeof row.id !== "string" || row.id.length === 0) return null;
  const total = typeof row.total === "number" ? row.total : 0;
  const correct = typeof row.correct === "number" ? row.correct : 0;
  if (!Number.isFinite(total) || !Number.isFinite(correct) || total <= 0) return null;
  return {
    id: row.id,
    title: typeof row.title === "string" ? row.title.slice(0, 120) : "",
    at: typeof row.at === "number" && Number.isFinite(row.at) ? row.at : Date.now(),
    total,
    correct: Math.min(correct, total),
    points: typeof row.points === "number" && Number.isFinite(row.points) && row.points > 0 ? row.points : 0,
  };
}

export function readExamRuns(): ExamRun[] {
  try {
    const raw = window.localStorage.getItem(EXAM_RUNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(parseRun)
      .filter((run): run is ExamRun => run !== null)
      .sort((a, b) => b.at - a.at)
      .slice(0, RUN_LIMIT);
  } catch {
    return [];
  }
}

/**
 * Adds one finished exam to the record. `saved` says whether the browser kept
 * it, so the page can tell the person when the record will not survive a reload.
 */
export function saveExamRun(run: ExamRun): { runs: ExamRun[]; saved: boolean } {
  const runs = [run, ...readExamRuns()].slice(0, RUN_LIMIT);
  try {
    window.localStorage.setItem(EXAM_RUNS_KEY, JSON.stringify(runs));
    return { runs, saved: true };
  } catch {
    return { runs, saved: false };
  }
}

/** True when this paper was finished before, so its points are already counted. */
export function isRunRecorded(runs: ExamRun[], id: string): boolean {
  return runs.some((run) => run.id === id);
}

/** The best score on this paper, as a share of the questions. */
export function bestRun(runs: ExamRun[], id: string): ExamRun | null {
  const own = runs.filter((run) => run.id === id);
  if (own.length === 0) return null;
  return own.reduce((best, run) => (run.correct / run.total > best.correct / best.total ? run : best), own[0]);
}

export interface SubjectBadge {
  title: string;
  count: number;
  /** Best share on that subject, as a whole percent. */
  best: number;
  /** Passed it at least once. */
  bronze: boolean;
  /** Reached 80% or more at least once. */
  silver: boolean;
  /** Answered every question right at least once. */
  gold: boolean;
  /** Finished three exams in this subject. */
  mastery: boolean;
}

/** One badge set per subject the person has finished an exam in. */
export function subjectBadges(runs: ExamRun[]): SubjectBadge[] {
  const bySubject = new Map<string, SubjectBadge>();
  for (const run of runs) {
    const title = run.title.trim();
    if (!title) continue;
    const score = scoreExam(run.correct, run.total);
    const existing = bySubject.get(title);
    if (existing) {
      existing.count += 1;
      existing.best = Math.max(existing.best, score.percent);
      existing.bronze = existing.bronze || score.passed;
      existing.silver = existing.silver || score.silver;
      existing.gold = existing.gold || score.perfect;
    } else {
      bySubject.set(title, {
        title,
        count: 1,
        best: score.percent,
        bronze: score.passed,
        silver: score.silver,
        gold: score.perfect,
        mastery: false,
      });
    }
    const row = bySubject.get(title);
    if (row) row.mastery = row.count >= 3;
  }
  return [...bySubject.values()].sort((a, b) => b.count - a.count || b.best - a.best);
}

export type ExamBadgeId = "first" | "perfect" | "sharp" | "five" | "week";

export interface ExamBadge {
  id: ExamBadgeId;
  earned: boolean;
}

/** Badges come from the record itself: nothing is stored twice. */
export function examBadges(runs: ExamRun[], streakDays = 0): ExamBadge[] {
  const shares = runs.map((run) => (run.total > 0 ? run.correct / run.total : 0));
  return [
    { id: "first", earned: runs.length >= 1 },
    { id: "perfect", earned: shares.some((share) => share === 1) },
    { id: "sharp", earned: shares.filter((share) => share >= SILVER_SHARE / 100).length >= 3 },
    { id: "five", earned: runs.length >= 5 },
    { id: "week", earned: streakDays >= STREAK_BADGE_DAYS },
  ];
}
