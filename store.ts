"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Everything in the daily-life store lives in this browser only: no server, no sync. */
export const LIFE_STORAGE_KEY = "nexus-life-v1";

export interface LifeTask {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  doneAt?: number;
}

export interface LifeNote {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface LifeFocus {
  /** completed focus sessions, by local date key (YYYY-MM-DD) */
  sessions: Record<string, number>;
  totalMinutes: number;
}

export interface LifeState {
  tasks: LifeTask[];
  notes: LifeNote[];
  focus: LifeFocus;
}

export const emptyLifeState: LifeState = {
  tasks: [],
  notes: [],
  focus: { sessions: {}, totalMinutes: 0 },
};

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const dayKey = (date = new Date()) => {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

function readState(): LifeState {
  try {
    const raw = window.localStorage.getItem(LIFE_STORAGE_KEY);
    if (!raw) return emptyLifeState;
    const parsed = JSON.parse(raw) as Partial<LifeState>;
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      focus:
        parsed.focus && typeof parsed.focus === "object"
          ? { sessions: parsed.focus.sessions ?? {}, totalMinutes: parsed.focus.totalMinutes ?? 0 }
          : { sessions: {}, totalMinutes: 0 },
    };
  } catch {
    return emptyLifeState;
  }
}

/**
 * Reads and writes one local workspace. The first render uses the empty state
 * so the server-rendered HTML and the first client render agree, then the
 * stored copy is loaded.
 */
export function useLifeState() {
  const [state, setState] = useState<LifeState>(emptyLifeState);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const skipSave = useRef(true);

  useEffect(() => {
    setState(readState());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    try {
      window.localStorage.setItem(LIFE_STORAGE_KEY, JSON.stringify(state));
      setSaveError(false);
    } catch {
      /* storage full or blocked: the UI keeps working in memory */
      setSaveError(true);
    }
  }, [state, loaded]);

  const update = useCallback((updater: (current: LifeState) => LifeState) => {
    setState((current) => updater(current));
  }, []);

  return { state, loaded, update, saveError };
}
