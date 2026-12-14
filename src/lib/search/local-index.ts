"use client";

import { ACADEMY_STORAGE_KEY, type Flashcard } from "@/lib/academy/flashcards";
import { FLOW_STORAGE_KEY, type SavedFlow } from "@/lib/flow/steps";
import { LIFE_STORAGE_KEY, type LifeState } from "@/lib/life/store";
import { fileKind, formatBytes, listFiles } from "@/lib/vault/db";

/** Where a stored item lives, so the palette can label it and open it. */
export type LocalKind = "card" | "note" | "task" | "flow" | "file";

export interface LocalHit {
  key: string;
  kind: LocalKind;
  href: string;
  title: string;
  /** body excerpt, file size or step count — shown under the title */
  detail: string;
  /** only set for tasks */
  done?: boolean;
  haystack: string;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const clip = (value: unknown, max = 140) => {
  const clean = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

/**
 * Reads everything the browser holds for this user — academy cards, notes,
 * tasks, saved flows and library files — into one flat index. Nothing leaves
 * the device: the palette searches this array in memory.
 */
export async function readLocalIndex(): Promise<LocalHit[]> {
  if (typeof window === "undefined") return [];
  const hits: LocalHit[] = [];

  const cards = readJson<Flashcard[]>(ACADEMY_STORAGE_KEY);
  if (Array.isArray(cards)) {
    for (const card of cards) {
      if (!card || typeof card.front !== "string" || !card.front.trim()) continue;
      hits.push({
        key: `card-${card.id}`,
        kind: "card",
        href: `/academy?find=${encodeURIComponent(card.id)}`,
        title: clip(card.front, 90),
        detail: clip(card.back),
        haystack: normalizeSearch(`${card.front} ${card.back ?? ""}`),
      });
    }
  }

  const life = readJson<LifeState>(LIFE_STORAGE_KEY);
  if (life && Array.isArray(life.notes)) {
    for (const note of life.notes) {
      if (!note) continue;
      const title = (note.title ?? "").trim() || clip(note.body, 60);
      if (!title) continue;
      hits.push({
        key: `note-${note.id}`,
        kind: "note",
        href: `/life?find=${encodeURIComponent(note.id)}`,
        title: clip(title, 90),
        detail: clip(note.body),
        haystack: normalizeSearch(`${note.title ?? ""} ${note.body ?? ""}`),
      });
    }
  }
  if (life && Array.isArray(life.tasks)) {
    for (const task of life.tasks) {
      if (!task || !task.title?.trim()) continue;
      hits.push({
        key: `task-${task.id}`,
        kind: "task",
        href: `/life?find=${encodeURIComponent(task.id)}`,
        title: clip(task.title, 90),
        detail: "",
        done: Boolean(task.done),
        haystack: normalizeSearch(task.title),
      });
    }
  }

  const flows = readJson<SavedFlow[]>(FLOW_STORAGE_KEY);
  if (Array.isArray(flows)) {
    for (const flow of flows) {
      if (!flow || !flow.name?.trim()) continue;
      const count = Array.isArray(flow.steps) ? flow.steps.length : 0;
      hits.push({
        key: `flow-${flow.id}`,
        kind: "flow",
        href: `/flow?find=${encodeURIComponent(flow.id)}`,
        title: clip(flow.name, 90),
        detail: String(count),
        haystack: normalizeSearch(flow.name),
      });
    }
  }

  try {
    const files = await listFiles();
    for (const file of files) {
      hits.push({
        key: `file-${file.id}`,
        kind: "file",
        href: `/vault?find=${encodeURIComponent(file.id)}`,
        title: clip(file.name, 90),
        detail: `${fileKind(file.type, file.name)} · ${formatBytes(file.size)}`,
        haystack: normalizeSearch(file.name),
      });
    }
  } catch {
    /* the library is closed or empty: search the rest */
  }

  return hits;
}

/**
 * Arabic-aware folding so a query typed without hamza or diacritics still
 * matches what was saved. Latin text is only lowercased.
 */
export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ئ/gu, "ي")
    .replace(/ؤ/gu, "و")
    .replace(/ة/gu, "ه")
    .replace(/\s+/gu, " ")
    .trim();
}
