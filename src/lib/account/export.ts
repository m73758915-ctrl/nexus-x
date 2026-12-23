"use client";

import { readLocal, SYNCED_KEYS, SYNC_EVENT, type Snapshot } from "./sync";

/**
 * The person's own data, in a file they keep.
 *
 * An account is a convenience, not a lock: everything the site knows about
 * someone is the same set of keys it already keeps in their browser, so an
 * export is that set written out as JSON, and an import is that JSON written
 * back. No server is involved, and the file is readable in any text editor.
 */
export const EXPORT_KIND = "ofoq-account-export";
export const EXPORT_VERSION = 1;

export interface ExportFile {
  app: "ofoq";
  kind: typeof EXPORT_KIND;
  version: number;
  exportedAt: string;
  email?: string;
  data: Snapshot;
}

/** What is inside, in the words the account page uses. */
export interface ExportSummary {
  entries: number;
  tasks: number;
  notes: number;
  cards: number;
  exams: number;
  xp: number;
}

export type ImportResult =
  | { ok: true; summary: ExportSummary; data: Snapshot }
  | { ok: false; reason: "notJson" | "notOurs" | "version" | "empty" };

function parseJson(value: string | undefined): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function summarise(data: Snapshot): ExportSummary {
  const xp = parseJson(data["nexus-xp-v1"]) as { total?: number } | null;
  const life = parseJson(data["nexus-life-v1"]) as { tasks?: unknown[]; notes?: unknown[] } | null;
  const cards = parseJson(data["nexus-academy-v1"]);
  const runs = parseJson(data["nexus-exam-runs-v1"]);
  return {
    entries: Object.keys(data).length,
    tasks: Array.isArray(life?.tasks) ? life.tasks.length : 0,
    notes: Array.isArray(life?.notes) ? life.notes.length : 0,
    cards: Array.isArray(cards) ? cards.length : 0,
    exams: Array.isArray(runs) ? runs.length : 0,
    xp: typeof xp?.total === "number" ? xp.total : 0,
  };
}

export function buildExport(email?: string): { file: ExportFile; text: string } {
  const file: ExportFile = {
    app: "ofoq",
    kind: EXPORT_KIND,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    ...(email ? { email } : {}),
    data: readLocal(),
  };
  return { file, text: JSON.stringify(file, null, 2) };
}

/** Reads a file's text without trusting a single field in it. */
export function parseExport(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: "notJson" };
  }
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "notJson" };
  const file = parsed as Partial<ExportFile>;
  if (file.kind !== EXPORT_KIND || file.app !== "ofoq") return { ok: false, reason: "notOurs" };
  if (typeof file.version !== "number" || file.version > EXPORT_VERSION) return { ok: false, reason: "version" };
  if (!file.data || typeof file.data !== "object") return { ok: false, reason: "empty" };

  const data: Snapshot = {};
  for (const key of SYNCED_KEYS) {
    const value = (file.data as Record<string, unknown>)[key];
    if (typeof value === "string") data[key] = value;
  }
  if (Object.keys(data).length === 0) return { ok: false, reason: "empty" };
  return { ok: true, summary: summarise(data), data };
}

/**
 * Replaces this browser's copy with the file's. The old keys go first so a
 * store the file does not carry cannot survive as a mix of two people's work.
 */
export function applyImport(data: Snapshot): ExportSummary {
  for (const key of SYNCED_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
  for (const [key, value] of Object.entries(data)) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  }
  try {
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {
    /* ignore */
  }
  return summarise(data);
}

/** Hands the file to the browser as a download. */
export function downloadExport(email?: string): ExportSummary {
  const { file, text } = buildExport(email);
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ofoq-data-${file.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return summarise(file.data);
}
