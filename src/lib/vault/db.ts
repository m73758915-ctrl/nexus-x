"use client";

/** A tiny IndexedDB wrapper: files stay on this device, never uploaded. */

export interface VaultFile {
  id: string;
  name: string;
  type: string;
  size: number;
  addedAt: number;
  favorite: boolean;
  blob: Blob;
}

const DB_NAME = "nexus-vault";
const DB_VERSION = 1;
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("indexeddb-unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("open-failed"));
  });
}

export async function listFiles(): Promise<VaultFile[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readonly");
    const request = transaction.objectStore(STORE).getAll();
    request.onsuccess = () => {
      const files = (request.result as VaultFile[]).sort((a, b) => b.addedAt - a.addedAt);
      resolve(files);
    };
    request.onerror = () => reject(request.error ?? new Error("read-failed"));
  });
}

export async function addFiles(files: File[]): Promise<VaultFile[]> {
  const db = await openDb();
  const stored: VaultFile[] = files.map((file) => ({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
    addedAt: Date.now(),
    favorite: false,
    blob: file,
  }));

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    stored.forEach((file) => store.put(file));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("write-failed"));
  });

  return stored;
}

export async function deleteFile(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("delete-failed"));
  });
}

export async function toggleFavorite(file: VaultFile): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put({ ...file, favorite: !file.favorite });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("update-failed"));
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function fileKind(type: string, name: string): "image" | "pdf" | "text" | "audio" | "video" | "other" {
  if (type.startsWith("image/")) return "image";
  if (type === "application/pdf" || name.toLowerCase().endsWith(".pdf")) return "pdf";
  if (type.startsWith("text/") || /\.(txt|md|json|csv|log)$/iu.test(name)) return "text";
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("video/")) return "video";
  return "other";
}

export interface RestoreEntry {
  name: string;
  type: string;
  size: number;
  addedAt: number;
  favorite: boolean;
  blob: Blob;
}

/**
 * Puts a backup's files back. Each one keeps its name, type, size, date and
 * favourite flag, so the kind filters and the favourites view show it in the
 * same place it was before. A file already present (same name, size and date)
 * is skipped, so restoring the same backup twice does not double the library.
 */
export async function restoreFiles(entries: RestoreEntry[]): Promise<{ added: number; skipped: number }> {
  const existing = await listFiles();
  const seen = new Set(existing.map((file) => `${file.name}|${file.size}|${file.addedAt}`));
  const fresh = entries.filter((entry) => !seen.has(`${entry.name}|${entry.size}|${entry.addedAt}`));
  if (fresh.length === 0) return { added: 0, skipped: entries.length };

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    fresh.forEach((entry, index) =>
      store.put({
        id: `r${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        name: entry.name,
        type: entry.type,
        size: entry.size,
        addedAt: entry.addedAt,
        favorite: entry.favorite,
        blob: entry.blob,
      }),
    );
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("restore-failed"));
  });
  return { added: fresh.length, skipped: entries.length - fresh.length };
}
