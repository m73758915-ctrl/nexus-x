"use client";

/**
 * XP: a small local ledger of things the person actually finished.
 *
 * It is not decoration. Points come from real actions — closing a Daily Life
 * task, finishing a focus session, marking a card known, finishing a generated
 * exam — and the first action of a new day also keeps the streak alive. Everything lives in this
 * browser, so it works offline and survives a reload.
 */

export type XpKind = "task" | "focus" | "card" | "day" | "exam" | "khulwa";

export interface XpEvent {
  id: string;
  kind: XpKind;
  points: number;
  at: number;
}

export interface XpState {
  total: number;
  events: XpEvent[];
  streakDays: number;
  lastDay: string | null;
}

export const XP_STORAGE_KEY = "nexus-xp-v1";
export const XP_EVENT = "nexus-xp-changed";

/** What each action is worth. Kept small so a level means something. */
export const XP_POINTS: Record<XpKind, number> = {
  task: 10,
  focus: 15,
  card: 5,
  day: 5,
  /**
   * The floor for a finished exam. An exam pays what it earned (10 points per
   * correct answer plus its bonuses), so the caller passes the amount.
   */
  exam: 10,
  /** One finished study-room session; the room itself enforces the daily cap. */
  khulwa: 20,
};

export const emptyXp: XpState = { total: 0, events: [], streakDays: 0, lastDay: null };

const MAX_EVENTS = 60;

export const xpDayKey = (date = new Date()) => {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const dayBefore = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - 1);
  return xpDayKey(date);
};

export function readXp(): XpState {
  try {
    const raw = window.localStorage.getItem(XP_STORAGE_KEY);
    if (!raw) return emptyXp;
    const parsed = JSON.parse(raw) as Partial<XpState>;
    return {
      total: typeof parsed.total === "number" && parsed.total >= 0 ? parsed.total : 0,
      events: Array.isArray(parsed.events) ? (parsed.events as XpEvent[]).slice(0, MAX_EVENTS) : [],
      streakDays: typeof parsed.streakDays === "number" ? parsed.streakDays : 0,
      lastDay: typeof parsed.lastDay === "string" ? parsed.lastDay : null,
    };
  } catch {
    return emptyXp;
  }
}

function writeXp(state: XpState) {
  try {
    window.localStorage.setItem(XP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: the session still works, the ledger just will not persist */
  }
  try {
    window.dispatchEvent(new Event(XP_EVENT));
  } catch {
    /* ignore */
  }
}

/**
 * Records one earned action and returns the ledger as it now stands.
 *
 * `amount` overrides the fixed table for actions whose worth is worked out
 * (an exam pays per correct answer), so there is still one ledger and one
 * streak for the whole site.
 */
export function awardXp(kind: XpKind, amount = XP_POINTS[kind]): XpState {
  const state = readXp();
  const now = new Date();
  const today = xpDayKey(now);
  const events = [...state.events];
  const earned = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : XP_POINTS[kind];
  let total = state.total + earned;
  let streakDays = state.streakDays;
  let lastDay = state.lastDay;

  events.unshift({ id: `${now.getTime()}-${kind}`, kind, points: earned, at: now.getTime() });

  if (lastDay !== today) {
    streakDays = lastDay === dayBefore(today) ? Math.max(1, streakDays) + 1 : 1;
    lastDay = today;
    total += XP_POINTS.day;
    events.unshift({ id: `${now.getTime()}-day`, kind: "day", points: XP_POINTS.day, at: now.getTime() });
  }

  const next: XpState = { total, events: events.slice(0, MAX_EVENTS), streakDays, lastDay };
  writeXp(next);
  return next;
}

export interface LevelInfo {
  level: number;
  into: number;
  span: number;
  toNext: number;
  /** 0–1, for a progress bar */
  progress: number;
}

/** Level 1 at zero, then 100, 160, 220… points per level: slower each time. */
export function levelInfo(total: number): LevelInfo {
  let level = 1;
  let floor = 0;
  let step = 100;
  while (total >= floor + step) {
    floor += step;
    level += 1;
    step += 60;
  }
  return {
    level,
    into: total - floor,
    span: step,
    toNext: floor + step - total,
    progress: Math.min(1, Math.max(0, (total - floor) / step)),
  };
}
