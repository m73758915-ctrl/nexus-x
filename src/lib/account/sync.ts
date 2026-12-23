"use client";

import { doc, getDoc, setDoc } from "firebase/firestore";
import { firestoreDb } from "./firebase";

/**
 * One document per person, holding the same keys this browser already keeps.
 *
 * The stores on this site were written one by one, each with its own shape and
 * its own change event. Rather than rewrite a dozen of them to talk to a
 * database, an account carries the values they already write to localStorage:
 * the document is a map from key to the exact JSON string the store saved. That
 * keeps one source of truth per store, keeps the site working for a visitor who
 * never signs in, and makes the first sign-in a copy rather than a migration
 * with a schema of its own.
 *
 * Only the person's own work travels. Device settings (theme, language, motion,
 * the collapsed sidebar) stay on the device, and the Personal Library's files
 * stay in this browser's IndexedDB — they are far past what one document may
 * hold.
 */
export const SYNCED_KEYS = [
  "nexus-xp-v1",
  "nexus-life-v1",
  "nexus-academy-v1",
  "nexus-exam-runs-v1",
  "nexus-exams-v1",
  "nexus-exams-hint-v1",
  "nexus-gpa-v1",
  "nexus-timetable-v1",
  "nexus-tool-usage-v1",
  "nexus-flow-v1",
  "nexus-khulwa-room-v1",
  "nexus-khulwa-session-v1",
  "nexus-khulwa-award-v1",
  "nexus-khulwa-material-v1",
] as const;

/** When this device last pushed, so a newer document from elsewhere wins. */
const STAMP_KEY = "nexus-sync-v1";

/** Fired after a pull or a sign-out so anything on screen can re-read its store. */
export const SYNC_EVENT = "nexus-account-synced";

export type Snapshot = Record<string, string>;

interface Stamp {
  uid: string;
  pushedAt: number;
}

function readStamp(): Stamp | null {
  try {
    const raw = window.localStorage.getItem(STAMP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Stamp>;
    if (typeof parsed.uid !== "string" || typeof parsed.pushedAt !== "number") return null;
    return { uid: parsed.uid, pushedAt: parsed.pushedAt };
  } catch {
    return null;
  }
}

function writeStamp(uid: string, pushedAt: number): void {
  try {
    window.localStorage.setItem(STAMP_KEY, JSON.stringify({ uid, pushedAt }));
  } catch {
    /* storage blocked: the next pull simply wins */
  }
}

/** Everything this browser holds that belongs to the person. */
export function readLocal(): Snapshot {
  const snapshot: Snapshot = {};
  for (const key of SYNCED_KEYS) {
    try {
      const value = window.localStorage.getItem(key);
      if (value !== null) snapshot[key] = value;
    } catch {
      /* storage blocked: nothing to send */
    }
  }
  return snapshot;
}

/** Writes a document into this browser. Returns true when anything changed. */
export function writeLocal(snapshot: Snapshot): boolean {
  let changed = false;
  for (const key of SYNCED_KEYS) {
    const value = snapshot[key];
    if (typeof value !== "string") continue;
    try {
      if (window.localStorage.getItem(key) !== value) {
        window.localStorage.setItem(key, value);
        changed = true;
      }
    } catch {
      /* storage blocked: keep what we can */
    }
  }
  if (changed) {
    try {
      window.dispatchEvent(new Event(SYNC_EVENT));
    } catch {
      /* ignore */
    }
  }
  return changed;
}

/** Removes the person's data from this browser, for sign-out on a shared device. */
export function clearLocal(): void {
  for (const key of SYNCED_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
  try {
    window.localStorage.removeItem(STAMP_KEY);
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {
    /* ignore */
  }
}

interface Remote {
  data: Snapshot;
  updatedAt: number;
}

async function fetchRemote(uid: string): Promise<Remote | null> {
  const snapshot = await getDoc(doc(firestoreDb(), "users", uid));
  if (!snapshot.exists()) return null;
  const raw = snapshot.data() as { data?: unknown; updatedAt?: unknown };
  const data: Snapshot = {};
  if (raw.data && typeof raw.data === "object") {
    for (const [key, value] of Object.entries(raw.data as Record<string, unknown>)) {
      if (typeof value === "string") data[key] = value;
    }
  }
  return { data, updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0 };
}

async function pushRemote(uid: string, email: string, snapshot: Snapshot): Promise<void> {
  const updatedAt = Date.now();
  await setDoc(doc(firestoreDb(), "users", uid), {
    schema: 1,
    email,
    updatedAt,
    data: snapshot,
  });
  writeStamp(uid, updatedAt);
}

export type SyncOutcome = "created" | "pulled" | "pushed" | "unchanged" | "failed";

/**
 * The one merge, run once per sign-in.
 *
 * No document yet: the account is new, so what this browser holds becomes the
 * account — that is the visitor's existing work arriving, not a reset.
 * A document and nothing here: another device's work arrives.
 * Both: whichever side wrote last wins, and the keys the other side alone has
 * are kept, so neither device silently loses a store.
 */
export async function syncOnSignIn(uid: string, email: string): Promise<SyncOutcome> {
  try {
    const remote = await fetchRemote(uid);
    const local = readLocal();
    const localCount = Object.keys(local).length;

    if (!remote || Object.keys(remote.data).length === 0) {
      await pushRemote(uid, email, local);
      return "created";
    }

    if (localCount === 0) {
      return writeLocal(remote.data) ? "pulled" : "unchanged";
    }

    const stamp = readStamp();
    const localWins = stamp?.uid === uid && stamp.pushedAt >= remote.updatedAt;
    if (localWins) {
      await pushRemote(uid, email, { ...remote.data, ...local });
      return "pushed";
    }
    return writeLocal({ ...local, ...remote.data }) ? "pulled" : "unchanged";
  } catch {
    return "failed";
  }
}

export async function pushNow(uid: string, email: string): Promise<boolean> {
  try {
    await pushRemote(uid, email, readLocal());
    return true;
  } catch {
    return false;
  }
}

/**
 * Watches the stores without touching any of them: every store already saves
 * through localStorage.setItem, so one wrapper is enough to know that the
 * person's work changed. Calls are batched by the caller — a burst of writes
 * becomes one document write a couple of seconds later.
 */
let writeListener: (() => void) | null = null;

export function setWriteListener(listener: (() => void) | null): void {
  writeListener = listener;
}

export function watchLocalWrites(): void {
  if (typeof window === "undefined") return;
  const proto = Storage.prototype as Storage & { __nxWatched?: boolean };
  if (proto.__nxWatched) return;
  const original = proto.setItem;
  proto.setItem = function (this: Storage, key: string, value: string) {
    original.call(this, key, value);
    if (this === window.localStorage && (SYNCED_KEYS as readonly string[]).includes(key)) {
      writeListener?.();
    }
  };
  proto.__nxWatched = true;
}
