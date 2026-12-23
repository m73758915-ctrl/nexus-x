"use client";

import { collection, getDocs } from "firebase/firestore";
import { firestoreDb } from "./firebase";
import { SYNCED_KEYS } from "./sync";

/**
 * The owner's view: every account, counted from the documents themselves.
 *
 * There is no analytics service behind this and nothing is estimated. Each row
 * is one person's own document — the same one their browser writes — read by
 * the one address the rules allow to read the collection. If that address is
 * not set, the dashboard says so instead of showing a number.
 */
const ADMIN_EMAILS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "")
  .split(",")
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);

export const adminEmailsConfigured = ADMIN_EMAILS.length > 0;

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase());
}

export interface AccountRow {
  uid: string;
  email: string;
  xp: number;
  level: number;
  streak: number;
  tasks: number;
  cards: number;
  exams: number;
  entries: number;
  updatedAt: number;
}

export interface SiteStats {
  accounts: number;
  activeLast7Days: number;
  totalXp: number;
  totalExams: number;
  totalCards: number;
  averageLevel: number;
  rows: AccountRow[];
}

function levelOf(total: number): number {
  let level = 1;
  let floor = 0;
  let step = 100;
  while (total >= floor + step) {
    floor += step;
    level += 1;
    step += 60;
  }
  return level;
}

function countOf(value: string | undefined): number {
  if (!value) return 0;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export async function readSiteStats(): Promise<SiteStats> {
  const snapshot = await getDocs(collection(firestoreDb(), "users"));
  const rows: AccountRow[] = [];
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  snapshot.forEach((docSnap) => {
    const raw = docSnap.data() as { email?: unknown; updatedAt?: unknown; data?: Record<string, unknown> };
    const data = (raw.data ?? {}) as Record<string, string>;
    let xp = 0;
    let streak = 0;
    try {
      const parsed = JSON.parse(data["nexus-xp-v1"] ?? "{}") as { total?: number; streakDays?: number };
      xp = typeof parsed.total === "number" ? parsed.total : 0;
      streak = typeof parsed.streakDays === "number" ? parsed.streakDays : 0;
    } catch {
      /* a document with no ledger is a person who has not earned yet */
    }
    let tasks = 0;
    try {
      const life = JSON.parse(data["nexus-life-v1"] ?? "{}") as { tasks?: unknown[] };
      tasks = Array.isArray(life.tasks) ? life.tasks.length : 0;
    } catch {
      /* ignore */
    }
    rows.push({
      uid: docSnap.id,
      email: typeof raw.email === "string" ? raw.email : "",
      xp,
      level: levelOf(xp),
      streak,
      tasks,
      cards: countOf(data["nexus-academy-v1"]),
      exams: countOf(data["nexus-exam-runs-v1"]),
      entries: SYNCED_KEYS.filter((key) => typeof data[key] === "string").length,
      updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
    });
  });

  rows.sort((a, b) => b.updatedAt - a.updatedAt);
  const totalXp = rows.reduce((sum, row) => sum + row.xp, 0);
  return {
    accounts: rows.length,
    activeLast7Days: rows.filter((row) => row.updatedAt >= weekAgo).length,
    totalXp,
    totalExams: rows.reduce((sum, row) => sum + row.exams, 0),
    totalCards: rows.reduce((sum, row) => sum + row.cards, 0),
    averageLevel: rows.length ? Math.round((rows.reduce((sum, row) => sum + row.level, 0) / rows.length) * 10) / 10 : 0,
    rows,
  };
}
