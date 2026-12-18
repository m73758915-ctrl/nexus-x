import { createHash } from "crypto";
import { del, get, list, put } from "@vercel/blob";

/**
 * A room has an identity, and a key opens it.
 *
 * The two used to be the same string: the code was the folder, so rotating it
 * meant copying files and anyone holding the old code still pointed at data
 * that answered. Now the room is an opaque id that never changes, the key is
 * only a lookup, and rotation is one write that swaps which key opens the room.
 * Files never move, so a rotation cannot lose one, and the old key stops
 * matching in the same instant the new one starts.
 */

const ROOM_PREFIX = "rooms";
const KEY_PREFIX = "keys";
const DATA_PREFIX = "khulwa";

export interface RoomRecord {
  id: string;
  /** sha256 of the key that opens the room right now */
  keyHash: string;
  createdAt: number;
  rotatedAt?: number;
}

export function keyHash(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 40);
}

export function freshKey(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function freshId(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function readJson<T>(pathname: string): Promise<T | null> {
  try {
    const stored = await get(pathname, { access: "private" });
    if (!stored || stored.statusCode !== 200) return null;
    return (await new Response(stored.stream).json()) as T;
  } catch {
    return null;
  }
}

async function writeJson(pathname: string, value: unknown): Promise<void> {
  await put(pathname, JSON.stringify(value), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

export async function readRoomRecord(id: string): Promise<RoomRecord | null> {
  return readJson<RoomRecord>(`${ROOM_PREFIX}/${id}.json`);
}

export async function writeRoomRecord(record: RoomRecord): Promise<void> {
  await writeJson(`${ROOM_PREFIX}/${record.id}.json`, record);
}

/** Where this room's files live: an id, never the key. */
export function roomPrefix(id: string): string {
  return `${DATA_PREFIX}/${id}/`;
}

async function hasFiles(prefix: string): Promise<boolean> {
  try {
    const result = await list({ prefix, limit: 1 });
    return result.blobs.length > 0;
  } catch {
    return false;
  }
}

/**
 * One-time move for rooms made before rooms had ids: their files sit under the
 * code itself, so they are copied to the room's new id and the old copies are
 * removed. The key keeps working throughout.
 */
async function migrateLegacy(key: string, id: string): Promise<void> {
  const from = `${DATA_PREFIX}/${key}/`;
  const to = roomPrefix(id);
  const moved: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const result = await list({ prefix: from, cursor, limit: 500 });
    for (const blob of result.blobs) {
      const stored = await get(blob.pathname, { access: "private" });
      if (!stored || stored.statusCode !== 200) continue;
      await put(`${to}${blob.pathname.slice(from.length)}`, stored.stream, {
        access: "private",
        contentType: stored.blob.contentType || "application/octet-stream",
        addRandomSuffix: false,
      });
      moved.push(blob.pathname);
    }
    if (!result.hasMore || !result.cursor) break;
    cursor = result.cursor;
  }
  if (moved.length > 0) await del(moved);
}

export interface Resolved {
  id: string;
  /** true when this key was moved from the old, key-as-folder layout just now */
  migrated: boolean;
}

/**
 * The key opens a room only if the room's record names it as the current key.
 * A stale index entry — the shape an old key leaves behind — resolves to the
 * room and is then refused by the record, so a rotated key never reaches a
 * single Blob read of the room's data.
 */
export async function resolveRoom(key: string, create = true): Promise<Resolved | null> {
  const hash = keyHash(key);
  const index = await readJson<{ id?: string }>(`${KEY_PREFIX}/${hash}.json`);
  if (index?.id) {
    const record = await readRoomRecord(index.id);
    if (record && record.keyHash === hash) return { id: record.id, migrated: false };
    return null;
  }

  // No index entry: either a new room, or one made before ids existed.
  const legacy = await hasFiles(`${DATA_PREFIX}/${key}/`);
  if (!create && !legacy) {
    // A read never makes a room: an unknown key must not cost a write.
    return null;
  }
  const id = freshId();
  if (legacy) await migrateLegacy(key, id);
  const record: RoomRecord = { id, keyHash: hash, createdAt: Date.now() };
  await writeJson(`${KEY_PREFIX}/${hash}.json`, { id });
  await writeRoomRecord(record);
  return { id, migrated: legacy };
}

/* -------------------------------------------------------------------------- */
/* A ceiling on new rooms: an address may open a few an hour, not an endless one */
/* -------------------------------------------------------------------------- */

/** How many new rooms one address may open in an hour. */
const ROOM_CREATE_LIMIT = 20;
const ROOM_CREATE_PREFIX = "limits/room-create";
const HOUR_MS = 60 * 60 * 1000;

/**
 * The creation cap: how many rooms this address has opened in the current hour,
 * and a marker for each one it opens.
 *
 * A room key is made in the browser, so a loop that invents keys used to invent
 * rooms — each one a namespace, each one storage and function time. Counting the
 * rooms an address opens puts a ceiling on that without asking anyone to sign in.
 * The counter lives in the store, not in memory, so two instances agree on it,
 * and a counter that fails never blocks the work: the cap exists to stop a loop,
 * not to punish a slow day.
 */
export async function overRoomCreateCap(ip: string): Promise<boolean> {
  const bucket = Math.floor(Date.now() / HOUR_MS);
  const prefix = `${ROOM_CREATE_PREFIX}/${keyHash(ip)}/${bucket}-`;
  let count = 0;
  try {
    const result = await list({ prefix, limit: ROOM_CREATE_LIMIT + 1 });
    count = result.blobs.length;
  } catch {
    count = 0;
  }
  if (count === 0) {
    // First room this hour: clear the markers of the hours before it.
    try {
      const older = await list({ prefix: `${ROOM_CREATE_PREFIX}/${keyHash(ip)}/`, limit: 200 });
      const stale = older.blobs.filter((blob) => !blob.pathname.startsWith(prefix)).map((blob) => blob.pathname);
      if (stale.length > 0) await del(stale);
    } catch {
      /* housekeeping is best effort */
    }
  }
  if (count >= ROOM_CREATE_LIMIT) return true;
  try {
    await put(`${prefix}${Math.random().toString(36).slice(2, 8)}.json`, "1", {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
    });
  } catch {
    /* counting is best effort */
  }
  return false;
}

/**
 * Swaps the key. The new key is written as an index entry first, but it opens
 * nothing until the room's record names it, and that record is a single write:
 * before it the old key works and the new one does not, after it the new key
 * works and the old one cannot. There is no moment when both work, and a
 * failure before the swap leaves the old key exactly as it was.
 */
export async function rotateRoomKey(id: string, currentKey: string): Promise<string> {
  const record = await readRoomRecord(id);
  if (!record) throw new Error("no_room");
  const next = freshKey();
  const nextHash = keyHash(next);
  await writeJson(`${KEY_PREFIX}/${nextHash}.json`, { id });
  await writeRoomRecord({ ...record, keyHash: nextHash, rotatedAt: Date.now() });
  // The old index entry is dead now; removing it is housekeeping, not security.
  await del([`${KEY_PREFIX}/${keyHash(currentKey)}.json`]).catch(() => undefined);
  return next;
}

/** Paths the client still holds may name the old code; the room id is what counts. */
export function normalisePath(id: string, given: string, key: string): string | null {
  const prefix = roomPrefix(id);
  const legacy = `${DATA_PREFIX}/${key}/`;
  const tail = given.startsWith(prefix)
    ? given.slice(prefix.length)
    : given.startsWith(legacy)
      ? given.slice(legacy.length)
      : given;
  // A file id is `<kind>/<stamp>-<name>`: no room, no key, no climbing out.
  if (!tail || tail.startsWith("/") || tail.includes("..") || !/^[a-z]+\/[^/]+$/i.test(tail)) return null;
  return `${prefix}${tail}`;
}

/** What the client sees instead of a storage path: the part after the room. */
export function fileId(pathname: string, id: string): string {
  const prefix = roomPrefix(id);
  return pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname;
}
