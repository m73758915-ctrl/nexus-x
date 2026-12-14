"use client";

/**
 * How often each tool is opened, counted locally and never sent anywhere.
 *
 * The Command Center uses it to put the tools this person actually reaches for
 * at the top. No history means no row: nothing is invented to fill the space.
 */
export const USAGE_KEY = "nexus-tool-usage-v1";

export interface ToolUsage {
  slug: string;
  count: number;
  lastAt: number;
}

export function readUsage(): ToolUsage[] {
  try {
    const raw = window.localStorage.getItem(USAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ToolUsage[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((row) => row && typeof row.slug === "string" && typeof row.count === "number")
      .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);
  } catch {
    return [];
  }
}

export function recordToolOpen(slug: string): void {
  try {
    const rows = readUsage();
    const found = rows.find((row) => row.slug === slug);
    const next = found
      ? rows.map((row) => (row.slug === slug ? { ...row, count: row.count + 1, lastAt: Date.now() } : row))
      : [...rows, { slug, count: 1, lastAt: Date.now() }];
    window.localStorage.setItem(USAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: no history, and the row simply stays absent */
  }
}
