"use client";

/**
 * الخلوة — the rules the study room runs on.
 *
 * Everything that is not a React component lives here: the words in both
 * languages, the room code that names a person's own shelf on the server, the
 * session ledger and the calls to the section's own API. Keeping it in one file
 * means the room can be deleted by deleting `src/app/khulwa`,
 * `src/components/khulwa`, `src/lib/khulwa` and the one entry in
 * `src/lib/sections.ts`, without reading a single line of another section.
 */
import { arNumbered } from "@/lib/i18n/plural";
import { xpDayKey } from "@/lib/xp/store";

/* -------------------------------------------------------------------------- */
/* XP                                                                          */
/* -------------------------------------------------------------------------- */

/**
 * A finished session pays a flat amount, never a rate per minute: a timer that
 * pays by the minute can be farmed by leaving a tab open, and one that pays per
 * tick punishes the person who studies in short sittings. The daily cap does
 * the rest of the work — past four sessions the room keeps counting minutes and
 * stops paying.
 */
export const SESSION_POINTS = 20;
export const DAILY_SESSION_CAP = 4;

/** The three lengths the room offers, in minutes. */
export const SESSION_LENGTHS = [25, 50, 90] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

/* -------------------------------------------------------------------------- */
/* Storage keys — all inside this section's namespace                          */
/* -------------------------------------------------------------------------- */

export const ROOM_KEY = "nexus-khulwa-room-v1";
export const SESSION_KEY = "nexus-khulwa-session-v1";
export const LOG_KEY = "nexus-khulwa-log-v1";
export const AWARD_KEY = "nexus-khulwa-award-v1";
export const SOUND_KEY = "nexus-khulwa-sound-v1";

/* -------------------------------------------------------------------------- */
/* Room code                                                                   */
/* -------------------------------------------------------------------------- */

/** Lower-case hex, long enough that guessing one is not a plan. */
const ROOM_PATTERN = /^[a-z0-9]{16,40}$/;

function randomRoom(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The code that names this person's shelf. It is made on the first visit and
 * kept in this browser; typing the same code on another device opens the same
 * shelf there, which is the whole reason files live on the server.
 */
export function readRoom(): string {
  try {
    const raw = window.localStorage.getItem(ROOM_KEY);
    if (raw && ROOM_PATTERN.test(raw)) return raw;
  } catch {
    /* storage blocked: fall through to a fresh code for this page load */
  }
  const fresh = randomRoom();
  try {
    window.localStorage.setItem(ROOM_KEY, fresh);
  } catch {
    /* the room still works for this visit */
  }
  return fresh;
}

/** Returns false when the code is not shaped like a room code. */
export function writeRoom(code: string): boolean {
  const clean = code.trim().toLowerCase().replace(/[\s-]/g, "");
  if (!ROOM_PATTERN.test(clean)) return false;
  try {
    window.localStorage.setItem(ROOM_KEY, clean);
  } catch {
    return false;
  }
  return true;
}

export const isValidRoom = (code: string) => ROOM_PATTERN.test(code);

/** Four-letter groups, because a 24-character run is hard to read off a screen. */
export function groupRoom(code: string): string {
  return code.replace(/(.{4})/g, "$1 ").trim();
}

/* -------------------------------------------------------------------------- */
/* Materials                                                                   */
/* -------------------------------------------------------------------------- */

export type MaterialKind = "summary" | "exam" | "other";

export interface Material {
  pathname: string;
  name: string;
  kind: MaterialKind;
  size: number;
  uploadedAt: string;
}

/** The file types the room can show. A .docx is kept and handed back, not previewed. */
export const ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

/**
 * One upload travels through this site's own route, which the platform caps at
 * 4.5 MB of request body, so the ceiling is set just under it. Anything larger
 * has to be split; that is the next thing this section needs, and the message
 * the person sees says the real number rather than pretending.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export function isAccepted(file: File): boolean {
  if (ACCEPTED_TYPES.includes(file.type)) return true;
  // Some phones hand over an empty type for HEIC and DOCX; fall back to the name.
  const lower = file.name.toLowerCase();
  return /\.(pdf|jpe?g|png|webp|heic|heif|docx)$/.test(lower);
}

export function canPreview(material: Material): boolean {
  const lower = material.name.toLowerCase();
  return /\.(pdf|jpe?g|png|webp|heic|heif)$/.test(lower);
}

/** Keeps the name readable in the store, drops what a path cannot carry. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|#%]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const cut = cleaned.length > 90 ? cleaned.slice(cleaned.length - 90) : cleaned;
  return cut || "file";
}

/** `khulwa/<room>/<kind>/<time>-<name>` — the pathname carries everything the list needs. */
export function uploadPathname(room: string, kind: MaterialKind, fileName: string): string {
  return `khulwa/${room}/${kind}/${Date.now()}-${cleanFileName(fileName)}`;
}

export function materialUrl(room: string, pathname: string, download = false): string {
  const params = new URLSearchParams({ action: "file", room, path: pathname });
  if (download) params.set("download", "1");
  return `/api/khulwa?${params.toString()}`;
}

export async function listMaterials(room: string): Promise<Material[]> {
  const params = new URLSearchParams({ action: "list", room });
  const response = await fetch(`/api/khulwa?${params.toString()}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`list failed: ${response.status}`);
  const payload = (await response.json()) as { files?: Material[] };
  return Array.isArray(payload.files) ? payload.files : [];
}

/** Sends one file through the section's own route and returns it as stored. */
export async function uploadMaterial(room: string, kind: MaterialKind, file: File): Promise<Material> {
  const form = new FormData();
  form.set("room", room);
  form.set("kind", kind);
  form.set("name", cleanFileName(file.name));
  form.set("file", file);
  const response = await fetch("/api/khulwa?action=put", { method: "POST", body: form });
  if (!response.ok) throw new Error(`upload failed: ${response.status}`);
  return (await response.json()) as Material;
}

export async function deleteMaterials(room: string, pathnames: string[]): Promise<void> {
  const response = await fetch("/api/khulwa?action=delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ room, pathnames }),
  });
  if (!response.ok) throw new Error(`delete failed: ${response.status}`);
}

/* -------------------------------------------------------------------------- */
/* Session ledger (this browser only)                                          */
/* -------------------------------------------------------------------------- */

export interface SessionEntry {
  at: number;
  minutes: number;
  points: number;
}

export interface RunningSession {
  durationSec: number;
  /** when a running session ends, in epoch ms; null while paused or idle */
  endsAt: number | null;
  /** seconds left while the clock is stopped */
  remainingSec: number;
  running: boolean;
}

export const idleSession = (minutes: number = SESSION_LENGTHS[0]): RunningSession => ({
  durationSec: minutes * 60,
  endsAt: null,
  remainingSec: minutes * 60,
  running: false,
});

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readSession(): RunningSession | null {
  const raw = readJson<Partial<RunningSession> | null>(SESSION_KEY, null);
  if (!raw || typeof raw.durationSec !== "number" || raw.durationSec <= 0) return null;
  return {
    durationSec: raw.durationSec,
    endsAt: typeof raw.endsAt === "number" ? raw.endsAt : null,
    remainingSec: typeof raw.remainingSec === "number" ? Math.max(0, raw.remainingSec) : raw.durationSec,
    running: raw.running === true && typeof raw.endsAt === "number",
  };
}

export function saveSession(session: RunningSession) {
  writeJson(SESSION_KEY, session);
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function readLog(): SessionEntry[] {
  const raw = readJson<SessionEntry[]>(LOG_KEY, []);
  return Array.isArray(raw)
    ? raw.filter((entry) => entry && typeof entry.at === "number" && typeof entry.minutes === "number")
    : [];
}

/** Keeps the last 200 finished sessions: enough for a term, small enough to stay cheap. */
export function appendLog(entry: SessionEntry): SessionEntry[] {
  const next = [entry, ...readLog()].slice(0, 200);
  writeJson(LOG_KEY, next);
  return next;
}

export interface DayStats {
  sessions: number;
  minutes: number;
  points: number;
}

export function statsForDay(entries: SessionEntry[], day = xpDayKey()): DayStats {
  return entries.reduce<DayStats>(
    (acc, entry) => {
      if (xpDayKey(new Date(entry.at)) !== day) return acc;
      return { sessions: acc.sessions + 1, minutes: acc.minutes + entry.minutes, points: acc.points + entry.points };
    },
    { sessions: 0, minutes: 0, points: 0 },
  );
}

/** How many sessions today have already paid, so the cap survives a reload. */
export function readAwardedToday(): number {
  const raw = readJson<{ day?: string; count?: number } | null>(AWARD_KEY, null);
  if (!raw || raw.day !== xpDayKey()) return 0;
  return typeof raw.count === "number" && raw.count > 0 ? raw.count : 0;
}

export function recordAward(): number {
  const count = readAwardedToday() + 1;
  writeJson(AWARD_KEY, { day: xpDayKey(), count });
  return count;
}

/* -------------------------------------------------------------------------- */
/* Small formatting helpers                                                    */
/* -------------------------------------------------------------------------- */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clockText(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

/* -------------------------------------------------------------------------- */
/* Words                                                                       */
/* -------------------------------------------------------------------------- */

const arForms = {
  sessions: { one: "جلسة", two: "جلستان", few: "جلسات", many: "جلسة" },
  files: { one: "ملف", two: "ملفان", few: "ملفات", many: "ملفاً" },
  minutes: { one: "دقيقة", two: "دقيقتان", few: "دقائق", many: "دقيقة" },
  points: { one: "نقطة", two: "نقطتان", few: "نقاط", many: "نقطة" },
};

export const khulwaText = {
  ar: {
    title: "الخلوة",
    sub: "غرفة دراسة هادئة: مؤقت يجمع نقاطاً، صوت خلفية، وملفاتك محفوظة على السيرفر.",
    tabs: { session: "الجلسة", library: "مكتبتي" },
    tabHint: "بدّل بين الجلسة ومكتبتك بدون ما تطلع من الصفحة.",
    session: {
      heading: "جلسة تركيز",
      lengthLabel: "مدة الجلسة",
      minutes: (n: number) => arNumbered(n, arForms.minutes),
      start: "ابدأ الجلسة",
      pause: "إيقاف مؤقت",
      resume: "كمّل",
      reset: "تصفير",
      running: "الجلسة شغالة",
      paused: "متوقفة مؤقتاً",
      idle: "اضغط ابدأ، وخلّي الصفحة مفتوحة.",
      finished: (points: number) => `خلصت الجلسة. ${arNumbered(points, arForms.points)} لك.`,
      interrupted: "الجلسة انقطعت لأن الصفحة كانت مسكّرة. ابدأ جلسة جديدة.",
      xpNote: (points: number, cap: number) =>
        `كل جلسة مكتملة تعطي ${arNumbered(points, arForms.points)}، بحد ${arNumbered(cap, arForms.sessions)} في اليوم.`,
      capReached: (cap: number) =>
        `وصلت سقف اليوم: ${arNumbered(cap, arForms.sessions)}. الجلسة الجاية تُحتسب دقائق، بلا نقاط.`,
      todayTitle: "اليوم",
      todaySessions: (n: number) => arNumbered(n, arForms.sessions),
      todayMinutes: (n: number) => arNumbered(n, arForms.minutes),
      todayPoints: (n: number) => arNumbered(n, arForms.points),
      logTitle: "آخر الجلسات",
      logEmpty: "ما في جلسات مكتملة بعد.",
    },
    sounds: {
      heading: "صوت الخلفية",
      sub: "يُولَّد داخل المتصفح، بلا ملفات تُنزّل وبلا إنترنت بعد فتح الصفحة.",
      silence: "صمت",
      rain: "مطر",
      waves: "أمواج",
      fire: "مدفأة",
      volume: "الصوت",
      blocked: "المتصفح منع تشغيل الصوت. اضغط على الصوت مرة ثانية.",
    },
    library: {
      heading: "ملفاتك",
      sub: "امتحاناتك وملخصاتك، محفوظة على السيرفر — تبقى لو مسحت المتصفح أو غيّرت الجهاز.",
      upload: "ارفع ملفاً",
      drop: "اسحب الملف هنا أو اضغط للاختيار",
      kinds: { summary: "ملخص", exam: "امتحان", other: "ملف" },
      kindPick: "النوع",
      accepted: "PDF أو صورة أو Word، حتى ٤ ميغابايت للملف الواحد.",
      uploading: (name: string) => `جارٍ رفع ${name}…`,
      uploaded: (name: string) => `رُفع ${name}.`,
      rejected: (name: string) => `${name}: النوع غير مدعوم أو الحجم أكبر من ٤ ميغابايت.`,
      failed: (name: string) => `${name}: فشل الرفع. جرّب مرة ثانية.`,
      open: "افتح",
      download: "نزّل",
      remove: "احذف",
      removeAsk: (name: string) => `أحذف ${name}؟ لا يمكن الرجوع.`,
      removed: "انحذف.",
      empty: "ما في ملفات بعد. ارفع أول ملخص أو امتحان.",
      emptyFilter: "ما في ملفات بهذا النوع.",
      loading: "جارٍ تحميل ملفاتك…",
      error: "تعذّر تحميل الملفات. تحقّق من الاتصال وأعد المحاولة.",
      retry: "أعد المحاولة",
      all: "الكل",
      search: "ابحث بالاسم…",
      noPreview: "هذا النوع يُنزّل ولا يُعرض داخل الصفحة.",
      roomTitle: "رمز الغرفة",
      roomSub: "نفس الرمز على جهاز ثاني يفتح نفس الملفات.",
      copy: "انسخ الرمز",
      copied: "انتسخ",
      copyFailed: "تعذّر النسخ. حدّد الرمز وانسخه يدوياً.",
      switchTitle: "افتح غرفة برمز",
      switchPlaceholder: "الصق الرمز هنا",
      switchAction: "افتح",
      switchBad: "الرمز غير صحيح. لازم يكون ٢٤ حرفاً وأرقاماً.",
      switchDone: "فتحت الغرفة.",
      storageNote: "الملفات تُرفع مباشرة إلى التخزين على السيرفر، لا تمر بمتصفحك كنسخة مؤقتة.",
    },
  },
  en: {
    title: "Al-Khalwa",
    sub: "A quiet study room: a timer that earns points, background sound, and your files kept on the server.",
    tabs: { session: "Session", library: "My library" },
    tabHint: "Switch between the session and your library without leaving the page.",
    session: {
      heading: "Focus session",
      lengthLabel: "Session length",
      minutes: (n: number) => `${n} min`,
      start: "Start session",
      pause: "Pause",
      resume: "Resume",
      reset: "Reset",
      running: "Session running",
      paused: "Paused",
      idle: "Press start and leave the page open.",
      finished: (points: number) => `Session finished. ${points} points are yours.`,
      interrupted: "The session broke because the page was closed. Start a new one.",
      xpNote: (points: number, cap: number) =>
        `Each finished session pays ${points} points, up to ${cap} a day.`,
      capReached: (cap: number) => `Today's cap is reached: ${cap} sessions. Further sessions count minutes, not points.`,
      todayTitle: "Today",
      todaySessions: (n: number) => `${n} ${n === 1 ? "session" : "sessions"}`,
      todayMinutes: (n: number) => `${n} ${n === 1 ? "minute" : "minutes"}`,
      todayPoints: (n: number) => `${n} ${n === 1 ? "point" : "points"}`,
      logTitle: "Recent sessions",
      logEmpty: "No finished sessions yet.",
    },
    sounds: {
      heading: "Background sound",
      sub: "Generated inside the browser: nothing to download, nothing fetched after the page opens.",
      silence: "Silence",
      rain: "Rain",
      waves: "Waves",
      fire: "Fireplace",
      volume: "Volume",
      blocked: "The browser blocked audio. Press the sound again.",
    },
    library: {
      heading: "Your files",
      sub: "Your exams and summaries, kept on the server — they survive clearing the browser or changing device.",
      upload: "Upload a file",
      drop: "Drop a file here, or click to choose",
      kinds: { summary: "Summary", exam: "Exam", other: "File" },
      kindPick: "Kind",
      accepted: "PDF, image or Word, up to 4 MB each.",
      uploading: (name: string) => `Uploading ${name}…`,
      uploaded: (name: string) => `${name} uploaded.`,
      rejected: (name: string) => `${name}: unsupported type, or larger than 4 MB.`,
      failed: (name: string) => `${name}: upload failed. Try again.`,
      open: "Open",
      download: "Download",
      remove: "Delete",
      removeAsk: (name: string) => `Delete ${name}? This cannot be undone.`,
      removed: "Deleted.",
      empty: "No files yet. Upload your first summary or exam.",
      emptyFilter: "No files of this kind.",
      loading: "Loading your files…",
      error: "Could not load the files. Check the connection and try again.",
      retry: "Try again",
      all: "All",
      search: "Search by name…",
      noPreview: "This kind downloads rather than showing in the page.",
      roomTitle: "Room code",
      roomSub: "The same code on another device opens the same files.",
      copy: "Copy the code",
      copied: "Copied",
      copyFailed: "The browser refused the copy. Select the code and copy it by hand.",
      switchTitle: "Open a room by code",
      switchPlaceholder: "Paste the code here",
      switchAction: "Open",
      switchBad: "That code is not valid. It is 24 letters and digits.",
      switchDone: "Room opened.",
      storageNote: "Files go straight from your device to storage on the server; they are not kept as a browser copy.",
    },
  },
} as const;
