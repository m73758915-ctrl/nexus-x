/**
 * The exam economy, in one plain module.
 *
 * It is deliberately not a client module: the route that writes the exam and
 * the page that grades it both read these numbers, so the questions asked and
 * the points paid can never drift apart.
 *
 * The shape of the reward is the point:
 *  - 10 XP for each right answer;
 *  - 50 XP more when the score reaches half;
 *  - half pay when the attempt does not reach half (the attempt only, never
 *    points already banked);
 *  - the level multiplies it: easy 0.8, medium 1.25, hard 2. One hard exam is
 *    worth about three easy ones, so grinding the easy level is not a strategy;
 *  - silver (80% or more) doubles that attempt;
 *  - repeating the same paper pays less each time, down to a quarter.
 */

export type ExamDifficulty = "easy" | "medium" | "hard";

export const XP_PER_CORRECT = 10;
export const XP_PASS_BONUS = 50;
export const PASS_SHARE = 50;
export const SILVER_SHARE = 80;
export const FAIL_FACTOR = 0.5;
export const STREAK_BADGE_DAYS = 7;

export const DIFFICULTIES: Record<ExamDifficulty, { questions: number; multiplier: number }> = {
  easy: { questions: 6, multiplier: 0.8 },
  medium: { questions: 8, multiplier: 1.25 },
  hard: { questions: 10, multiplier: 2 },
};

export const isDifficulty = (value: unknown): value is ExamDifficulty =>
  value === "easy" || value === "medium" || value === "hard";

/** 1 on the first attempt, then 0.5, 0.35, and 0.25 from the fourth on. */
export function repeatFactor(priorRuns: number): number {
  const table = [1, 0.5, 0.35, 0.25];
  const index = Math.min(Math.max(0, Math.floor(priorRuns)), table.length - 1);
  return table[index];
}

export interface ExamScore {
  correct: number;
  total: number;
  percent: number;
  /** Points for the right answers alone, before anything else. */
  base: number;
  /** 1 normally, FAIL_FACTOR below the pass mark: it lowers this attempt only. */
  failFactor: number;
  /** The bonus for passing. */
  bonus: number;
  /** The difficulty multiplier. */
  difficulty: number;
  /** 2 once the attempt reaches silver. */
  silver: number;
  /** 1 on the first attempt, less when the same paper is taken again. */
  repeat: number;
  /** How many times this paper had been finished before this attempt. */
  priorRuns: number;
  /** What the attempt is worth in total. */
  points: number;
  passed: boolean;
  perfect: boolean;
}

export function scoreExam(
  correct: number,
  total: number,
  level: ExamDifficulty = "medium",
  priorRuns = 0,
): ExamScore {
  const safeTotal = Math.max(0, total);
  const safeCorrect = Math.min(Math.max(0, correct), safeTotal);
  const percent = safeTotal > 0 ? Math.round((safeCorrect / safeTotal) * 100) : 0;
  const passed = percent >= PASS_SHARE;
  const base = safeCorrect * XP_PER_CORRECT;
  const failFactor = passed ? 1 : FAIL_FACTOR;
  const bonus = passed ? XP_PASS_BONUS : 0;
  const difficulty = DIFFICULTIES[level]?.multiplier ?? 1;
  const silver = percent >= SILVER_SHARE ? 2 : 1;
  const repeat = repeatFactor(priorRuns);
  return {
    correct: safeCorrect,
    total: safeTotal,
    percent,
    base,
    failFactor,
    bonus,
    difficulty,
    silver,
    repeat,
    priorRuns,
    points: Math.round((base * failFactor + bonus) * difficulty * silver * repeat),
    passed,
    perfect: safeTotal > 0 && safeCorrect === safeTotal,
  };
}
