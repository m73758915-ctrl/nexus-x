"use client";

/**
 * الخلوة — the rules the study room runs on.
 *
 * Everything that is not a React component lives here: the words in both
 * languages, the room code that names a person's own shelf on the server, the
 * calls to the section's own API, and the small arithmetic that decides what a
 * session pays. Keeping it in one file means the room can be deleted by deleting
 * `src/app/khulwa`, `src/components/khulwa`, `src/lib/khulwa` and the one entry
 * in `src/lib/sections.ts`, without reading a line of another section.
 */
import { arNumbered } from "@/lib/i18n/plural";
import { xpDayKey } from "@/lib/xp/store";

/* -------------------------------------------------------------------------- */
/* What a session pays                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Time alone earns nothing. A session pays for what its exam proved: points per
 * correct answer, never a rate per minute, and never a deduction. A weak attempt
 * earns little; it can never pull the running total down, because the only
 * thing that touches the ledger is `awardXp`, and it only adds.
 */
export const POINTS_PER_CORRECT = 6;
/**
 * A session that genuinely ran is never worth zero. He studied; the exam only
 * measures how well it landed. So showing up pays a floor and the exam lifts it,
 * and the result screen shows the two lines apart so the floor is visible.
 */
export const FLOOR_POINTS = 8;
export const DAILY_SESSION_CAP = 4;
export const DAILY_POINTS_CAP = 100;
export const EXAM_QUESTIONS = 6;

/** The three lengths the room offers, in minutes. */
export const SESSION_LENGTHS = [25, 50, 90] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

/** How often the room asks whether the person is still there, in minutes. */
export const CHECKIN_EVERY_MIN = 10;
/** How long that question waits before the session pauses itself. */
export const CHECKIN_GRACE_SEC = 45;

export function examBonus(correct: number): number {
  return Math.max(0, Math.round(correct) * POINTS_PER_CORRECT);
}

/** Floor plus bonus: what a finished session pays before the daily cap. */
export function sessionPoints(correct: number): number {
  return FLOOR_POINTS + examBonus(correct);
}

/* -------------------------------------------------------------------------- */
/* Storage keys — all inside this section's namespace                          */
/* -------------------------------------------------------------------------- */

export const ROOM_KEY = "nexus-khulwa-room-v1";
export const SESSION_KEY = "nexus-khulwa-session-v1";
export const AWARD_KEY = "nexus-khulwa-award-v1";
export const MOOD_KEY = "nexus-khulwa-mood-v1";
export const VOLUME_KEY = "nexus-khulwa-volume-v1";
export const MATERIAL_KEY = "nexus-khulwa-material-v1";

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
 * The code that names this person's shelf on the server. It is made on the first
 * visit and kept in this browser; typing the same code on another device opens
 * the same shelf, files and session history included. The site has no accounts
 * yet, so this code is the closest thing it has to a user id — which is also why
 * it is 24 random characters and never leaves this origin.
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
 * 4.5 MB of request body, so the ceiling sits just under it. Splitting larger
 * files is the next thing this section needs; until then the message says the
 * real number instead of promising more.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export function isAccepted(file: File): boolean {
  if (ACCEPTED_TYPES.includes(file.type)) return true;
  // Some phones hand over an empty type for HEIC and DOCX; fall back to the name.
  return /\.(pdf|jpe?g|png|webp|heic|heif|docx)$/.test(file.name.toLowerCase());
}

/** Only a PDF or an image can be read by the model that writes the session exam. */
export function canExamine(material: Material): boolean {
  return /\.(pdf|jpe?g|png|webp|heic|heif)$/i.test(material.name);
}

export function canPreview(material: Material): boolean {
  return /\.(pdf|jpe?g|png|webp|heic|heif)$/i.test(material.name);
}

/** Keeps the name readable in the store, drops what a path cannot carry. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|#%]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned.length > 90 ? cleaned.slice(cleaned.length - 90) : cleaned) || "file";
}

/**
 * The room code travels as a header, never in a URL: a link that carries it
 * would be a key left in the address bar, the history and any screenshot.
 */
const ROOM_HEADER = "x-khulwa-room";
const PATH_HEADER = "x-khulwa-path";

/** The store keeps files under the room; requests name only what follows it. */
export function fileTail(room: string, pathname: string): string {
  const prefix = `khulwa/${room}/`;
  return pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname;
}

let pairing: Promise<boolean> | null = null;

/**
 * The code is used once per device, here. Everything after this rides on the
 * session cookie the server sets, so the code stops travelling.
 */
export function resetSession(): void {
  pairing = null;
}

export function ensureSession(room: string): Promise<boolean> {
  if (!pairing) {
    pairing = fetch("/api/khulwa?action=pair", { method: "POST", headers: { [ROOM_HEADER]: room } })
      .then((response) => response.ok)
      .catch(() => false);
  }
  return pairing;
}

export interface Device {
  id: string;
  label: string;
  createdAt: number;
  lastSeenAt: number;
  current: boolean;
}

export async function fetchDevices(room: string): Promise<Device[]> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=devices", { cache: "no-store" });
  if (!response.ok) throw new Error(`devices failed: ${response.status}`);
  const payload = (await response.json()) as { devices?: Device[] };
  return Array.isArray(payload.devices) ? payload.devices : [];
}

export async function revokeDevice(room: string, deviceId: string): Promise<void> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=revoke", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceId }),
  });
  if (!response.ok) throw new Error(`revoke failed: ${response.status}`);
}

export async function revokeAllDevices(room: string): Promise<void> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=revoke-all", { method: "POST" });
  if (!response.ok) throw new Error(`revoke-all failed: ${response.status}`);
}

/** One private file, fetched with the room in a header and handed back as a blob. */
export async function materialBlobUrl(room: string, pathname: string): Promise<string> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=file", {
    headers: { [PATH_HEADER]: fileTail(room, pathname) },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`file failed: ${response.status}`);
  return URL.createObjectURL(await response.blob());
}

export async function openMaterial(room: string, pathname: string): Promise<void> {
  const url = await materialBlobUrl(room, pathname);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadMaterial(room: string, pathname: string, name: string): Promise<void> {
  const url = await materialBlobUrl(room, pathname);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Retires a code that has been pasted somewhere: everything moves, then the old one is emptied. */
export async function rotateRoom(room: string): Promise<string> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=rotate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: room }),
  });
  if (!response.ok) throw new Error(`rotate failed: ${response.status}`);
  const payload = (await response.json()) as { room?: string };
  if (!payload.room || !ROOM_PATTERN.test(payload.room)) throw new Error("rotate failed");
  // The old session died with the old code: the next call pairs with the new one.
  resetSession();
  return payload.room;
}

export async function listMaterials(room: string): Promise<Material[]> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=list", { cache: "no-store" });
  if (!response.ok) throw new Error(`list failed: ${response.status}`);
  const payload = (await response.json()) as { files?: Material[] };
  return Array.isArray(payload.files) ? payload.files : [];
}

/** Sends one file through the section's own route and returns it as stored. */
export async function uploadMaterial(room: string, kind: MaterialKind, file: File): Promise<Material> {
  const form = new FormData();
  form.set("kind", kind);
  form.set("name", cleanFileName(file.name));
  form.set("file", file);
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=put", { method: "POST", body: form });
  if (!response.ok) throw new Error(`upload failed: ${response.status}`);
  return (await response.json()) as Material;
}

export async function deleteMaterials(room: string, pathnames: string[]): Promise<void> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pathnames: pathnames.map((pathname) => fileTail(room, pathname)) }),
  });
  if (!response.ok) throw new Error(`delete failed: ${response.status}`);
}

/* -------------------------------------------------------------------------- */
/* The session exam                                                            */
/* -------------------------------------------------------------------------- */

export interface OutlineChapter {
  /** the name as the file writes it, never rewritten */
  label: string;
  /** the same name in the interface's language, for reading */
  labelLocal: string;
  from: number | null;
  to: number | null;
}

export interface ExamQuestion {
  q: string;
  options: string[];
  correct: number;
  why: string;
}

export interface SessionExam {
  title: string;
  scope: string;
  questions: ExamQuestion[];
}

/** Asks the file itself what it is made of, so the question is a list, not free text. */
export async function fetchOutline(
  room: string,
  pathname: string,
  lang: "ar" | "en",
): Promise<OutlineChapter[]> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=outline", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: fileTail(room, pathname), lang }),
  });
  if (!response.ok) throw new Error(`outline failed: ${response.status}`);
  const payload = (await response.json()) as { chapters?: OutlineChapter[] };
  return Array.isArray(payload.chapters) ? payload.chapters : [];
}

export async function generateExam(
  room: string,
  pathname: string,
  chapter: OutlineChapter,
  lang: "ar" | "en",
): Promise<SessionExam> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=exam", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      path: fileTail(room, pathname),
      label: chapter.label,
      from: chapter.from,
      to: chapter.to,
      count: EXAM_QUESTIONS,
      lang,
    }),
  });
  if (!response.ok) throw new Error(`exam failed: ${response.status}`);
  return (await response.json()) as SessionExam;
}

/* -------------------------------------------------------------------------- */
/* Session history (on the server)                                             */
/* -------------------------------------------------------------------------- */

export interface SessionRecord {
  at: number;
  minutes: number;
  material: string;
  materialPath: string;
  scope: string;
  score: number;
  correct: number;
  total: number;
  points: number;
}

export async function fetchHistory(room: string): Promise<SessionRecord[]> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=log", { cache: "no-store" });
  if (!response.ok) throw new Error(`log failed: ${response.status}`);
  const payload = (await response.json()) as { sessions?: SessionRecord[] };
  return Array.isArray(payload.sessions) ? payload.sessions : [];
}

export async function saveSessionRecord(room: string, record: SessionRecord): Promise<void> {
  await ensureSession(room);
  const response = await fetch("/api/khulwa?action=log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...record }),
  });
  if (!response.ok) throw new Error(`log write failed: ${response.status}`);
}

export interface DayStats {
  sessions: number;
  minutes: number;
  points: number;
}

export function statsForDay(records: SessionRecord[], day = xpDayKey()): DayStats {
  return records.reduce<DayStats>(
    (acc, record) => {
      if (xpDayKey(new Date(record.at)) !== day) return acc;
      return {
        sessions: acc.sessions + 1,
        minutes: acc.minutes + (record.minutes || 0),
        points: acc.points + (record.points || 0),
      };
    },
    { sessions: 0, minutes: 0, points: 0 },
  );
}

/* -------------------------------------------------------------------------- */
/* The running clock                                                           */
/* -------------------------------------------------------------------------- */

export interface RunningSession {
  durationSec: number;
  /** when a running session ends, in epoch ms; null while paused or idle */
  endsAt: number | null;
  /** seconds left while the clock is stopped */
  remainingSec: number;
  running: boolean;
  materialPath: string | null;
  materialName: string | null;
}

export const idleSession = (minutes: number = SESSION_LENGTHS[0]): RunningSession => ({
  durationSec: minutes * 60,
  endsAt: null,
  remainingSec: minutes * 60,
  running: false,
  materialPath: null,
  materialName: null,
});

export function readSession(): RunningSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RunningSession>;
    if (typeof parsed.durationSec !== "number" || parsed.durationSec <= 0) return null;
    return {
      durationSec: parsed.durationSec,
      endsAt: typeof parsed.endsAt === "number" ? parsed.endsAt : null,
      remainingSec: typeof parsed.remainingSec === "number" ? Math.max(0, parsed.remainingSec) : parsed.durationSec,
      running: parsed.running === true && typeof parsed.endsAt === "number",
      materialPath: typeof parsed.materialPath === "string" ? parsed.materialPath : null,
      materialName: typeof parsed.materialName === "string" ? parsed.materialName : null,
    };
  } catch {
    return null;
  }
}

export function saveSession(session: RunningSession) {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function readChosenMaterial(): Material | null {
  try {
    const raw = window.localStorage.getItem(MATERIAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Material;
    return parsed && typeof parsed.pathname === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveChosenMaterial(material: Material | null) {
  try {
    if (material) window.localStorage.setItem(MATERIAL_KEY, JSON.stringify(material));
    else window.localStorage.removeItem(MATERIAL_KEY);
  } catch {
    /* ignore */
  }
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
  minutes: { one: "دقيقة", two: "دقيقتان", few: "دقائق", many: "دقيقة" },
  points: { one: "نقطة", two: "نقطتان", few: "نقاط", many: "نقطة" },
  questions: { one: "سؤال", two: "سؤالان", few: "أسئلة", many: "سؤالاً" },
};

export const khulwaText = {
  ar: {
    title: "الخلوة",
    sub: "غرفة دراسة هادئة: جلسة بتركيز، صوت خلفية، وامتحان قصير في آخرها هو اللي بيعطي النقاط.",
    tabs: { session: "الجلسة", library: "مكتبتي" },
    tabHint: "بدّل بين الجلسة ومكتبتك بدون ما تطلع من الصفحة.",
    session: {
      heading: "جلسة تركيز",
      lengthLabel: "مدة الجلسة",
      minutes: (n: number) => arNumbered(n, arForms.minutes),
      materialTitle: "المادة اللي بتدرسها",
      materialHint: "الجلسة بتحتاج مادة من مكتبتك، عشان امتحان آخرها يكون منها.",
      materialNone: "ما في ملفات بعد. ارفع ملخص أو امتحان من «مكتبتي».",
      materialLink: "افتح مكتبتي",
      materialChange: "غيّر المادة",
      start: "ابدأ الجلسة",
      pause: "إيقاف مؤقت",
      resume: "كمّل",
      reset: "تصفير",
      running: "الجلسة شغالة",
      paused: "متوقفة مؤقتاً",
      idle: "اختار المادة، وبعدها اضغط ابدأ.",
      pausedHidden: "وقفت الجلسة لحالها لأن الصفحة انتركت أو الجوال انقفل.",
      checkinTitle: "بعدك معي؟",
      checkinBody: "الجلسة شغالة. اضغط «معك» عشان تضل ماشية.",
      checkinOk: "معك",
      checkinMissed: "ما وصل جواب، فوقّفت الجلسة مؤقتاً.",
      xpNote: (per: number, cap: number, floor: number) =>
        `كل جلسة مكتملة تعطي ${arNumbered(floor, arForms.points)} على الأقل، و${arNumbered(per, arForms.points)} لكل جواب صحيح في امتحانها، بحد ${arNumbered(cap, arForms.points)} في اليوم.`,
      todayTitle: "اليوم",
      logTitle: "سجل الجلسات",
      logEmpty: "ما في جلسات مسجّلة بعد. أول جلسة بتظهر هنا مع نتيجتها.",
      historyError: "تعذّر تحميل السجل. تحقّق من الاتصال.",
      endTitle: "خلصت الجلسة",
      endSub: (minutes: number) => `جلست ${arNumbered(minutes, arForms.minutes)}.`,
      scopeAsk: (material: string) => `كم قرأت من ${material}؟`,
      scopeHint: "اختار من هيكل الملف نفسه، عشان الامتحان يكون على اللي قرأته بالضبط.",
      scopeLoading: "عم بقرأ فهرس الملف…",
      scopeError: "تعذّر قراءة فهرس الملف. جرّب مرة ثانية.",
      scopePick: "اختار الفصل",
      scopeAll: "الملف كامل",
      scopeContinue: "جهّز امتحان الجلسة",
      examTitle: "امتحان الجلسة",
      examLoading: "عم بجهّز أسئلة من اللي قرأته…",
      examSub: (scope: string) => `من «${scope}» فقط.`,
      examError: "تعذّر تجهيز الامتحان. جرّب مرة ثانية.",
      answered: (n: number, total: number) => `${n} من ${total}`,
      submit: "صحّح الامتحان",
      resultTitle: "نتيجة الجلسة",
      resultScore: (correct: number, total: number) =>
        `${arNumbered(correct, arForms.questions)} من ${arNumbered(total, arForms.questions)}`,
      resultFloor: (points: number) => `حضور الجلسة: +${arNumbered(points, arForms.points)}`,
      resultBonus: (points: number) => `امتحان الجلسة: +${arNumbered(points, arForms.points)}`,
      resultEarned: (points: number) => `هذه الجلسة: ${arNumbered(points, arForms.points)}`,
      resultNoSubtract: "المجموع ما نزل. الامتحان الضعيف ما بيسحب من رصيدك، بس ما بيضيف عليه.",
      resultSaved: "انحفظت الجلسة في سجلك.",
      resultSaveFailed: "تعذّر حفظ الجلسة في السجل. النقاط انحسبت بمتصفحك.",
      again: "جلسة جديدة",
      reviewTitle: "مراجعة الأسئلة",
      reviewCorrect: "الجواب الصحيح",
      reviewYours: "جوابك",
      reviewWhy: "ليش؟",
      reviewRight: "صح",
      reviewWrong: "خطأ",
    },
    sounds: {
      heading: "صوت الخلوة",
      sub: "موسيقى هادئة تُولَّد داخل المتصفح: بلا ملفات تُنزّل، بلا حقوق مشكوك فيها، وبلا إيقاع يشدّك عن القراءة. تبدأ مع الجلسة وتوقف معها.",
      moods: { silence: "بدون", pad: "باد", piano: "بيانو", rain: "مطر", lofi: "لو-فاي", wind: "ريح", ocean: "بحر", bell: "جرس", fire: "مدفأة", forest: "غابة", file: "ملفّي" },
      ownNote: "من جهازك، ما بينرفع على السيرفر.",
      ownPick: "اختَر ملف صوت من جهازك",
      ownClear: "امسح الملف",
      ownBadFormat: "ما قدرنا نشغّل هذا الملف: المتصفح ما بيعرف صيغته. جرّب MP3 أو M4A أو WAV.",
      ownTooBig: "الملف كبير كتير (فوق ٣٠ ميغا). جرّب ملف أصغر.",
      ownFailed: "الملف انفتح بس ما اشتغل. جرّب ملف تاني.",
      ownSaved: "الملف محفوظ على جهازك، وبيرجع لحاله إذا حدّثت الصفحة.",
      volume: "الصوت",
      blocked: "المتصفح منع تشغيل الصوت. اضغط على النوع مرة ثانية.",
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
      roomTitle: "رمز الغرفة",
      roomSub: "نفس الرمز على جهاز ثاني يفتح نفس الملفات ونفس السجل.",
      copy: "انسخ الرمز",
      copied: "انتسخ",
      devicesTitle: "الأجهزة المتصلة",
      devicesEmpty: "ما في أجهزة متصلة بعد.",
      deviceThis: "هذا الجهاز",
      deviceRevoke: "أوقف",
      devicesRevokeAll: "أوقف كل الأجهزة الثانية",
      deviceFirst: (when: string) => `من ${when}`,
      deviceLast: (when: string) => `آخر استخدام ${when}`,
      deviceRevoked: "انقطع الجهاز.",
      devicesRevokedAll: "انقطعوا كلهم. هذا الجهاز بقي شغال.",
      devicesFailed: "تعذّر تحميل الأجهزة.",
      rotate: "بدّل رمز الغرفة",
      rotateAsk: "بينتقل كل شي بالغرفة لرمز جديد، والرمز القديم بيبطل يفتح أي شي. نكمّل؟",
      rotateDone: "صار في رمز جديد. القديم ما بيفتح شي.",
      rotateFailed: "تعذّر تبديل الرمز. جرّب مرة ثانية.",
      copyFailed: "تعذّر النسخ. حدّد الرمز وانسخه يدوياً.",
      switchTitle: "افتح غرفة برمز",
      switchPlaceholder: "الصق الرمز هنا",
      switchAction: "افتح",
      switchBad: "الرمز غير صحيح. لازم يكون ٢٤ حرفاً وأرقاماً.",
      switchDone: "فتحت الغرفة.",
      storageNote: "الملفات تُحفظ على السيرفر، لا نسخة في متصفحك.",
    },
  },
  en: {
    title: "Al-Khalwa",
    sub: "A quiet study room: one focused session, background sound, and a short exam at the end that decides the points.",
    tabs: { session: "Session", library: "My library" },
    tabHint: "Switch between the session and your library without leaving the page.",
    session: {
      heading: "Focus session",
      lengthLabel: "Session length",
      minutes: (n: number) => `${n} min`,
      materialTitle: "What you are studying",
      materialHint: "A session needs one of your files, so its exam can be built from it.",
      materialNone: "No files yet. Upload a summary or an exam from “My library”.",
      materialLink: "Open my library",
      materialChange: "Change material",
      start: "Start session",
      pause: "Pause",
      resume: "Resume",
      reset: "Reset",
      running: "Session running",
      paused: "Paused",
      idle: "Pick the material, then press start.",
      pausedHidden: "The session paused itself: the page was left or the phone locked.",
      checkinTitle: "Still with me?",
      checkinBody: "The session is running. Press “Here” to keep it going.",
      checkinOk: "Here",
      checkinMissed: "No answer, so the session paused itself.",
      xpNote: (per: number, cap: number, floor: number) =>
        `A finished session always pays at least ${floor}, plus ${per} for each correct answer in its exam, up to ${cap} a day.`,
      todayTitle: "Today",
      logTitle: "Session history",
      logEmpty: "No sessions yet. The first one shows up here with its result.",
      historyError: "Could not load the history. Check the connection.",
      endTitle: "Session finished",
      endSub: (minutes: number) => `You sat for ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
      scopeAsk: (material: string) => `How much of ${material} did you cover?`,
      scopeHint: "Pick from the file's own structure, so the exam covers exactly that.",
      scopeLoading: "Reading the file's outline…",
      scopeError: "Could not read the file's outline. Try again.",
      scopePick: "Pick the chapter",
      scopeAll: "The whole file",
      scopeContinue: "Build the session exam",
      examTitle: "Session exam",
      examLoading: "Writing questions from what you covered…",
      examSub: (scope: string) => `From “${scope}” only.`,
      examError: "Could not build the exam. Try again.",
      answered: (n: number, total: number) => `${n} of ${total}`,
      submit: "Score it",
      resultTitle: "Session result",
      resultScore: (correct: number, total: number) => `${correct} of ${total} correct`,
      resultFloor: (points: number) => `Showing up: +${points} points`,
      resultBonus: (points: number) => `Session exam: +${points} points`,
      resultEarned: (points: number) => `This session: ${points} points`,
      resultNoSubtract: "Your total did not go down. A weak exam cannot take points away; it just adds none.",
      resultSaved: "The session is saved in your history.",
      resultSaveFailed: "Could not save the session to the history. The points still counted in this browser.",
      again: "New session",
      reviewTitle: "Question review",
      reviewCorrect: "Correct answer",
      reviewYours: "Your answer",
      reviewWhy: "Why?",
      reviewRight: "Right",
      reviewWrong: "Wrong",
    },
    sounds: {
      heading: "Room sound",
      sub: "Calm music generated inside the browser: nothing to download, no unclear rights, and no beat to pull you off the page. It starts with the session and stops with it.",
      moods: { silence: "None", pad: "Pad", piano: "Piano", rain: "Rain", lofi: "Lo-fi", wind: "Wind", ocean: "Ocean", bell: "Bell", fire: "Fireplace", forest: "Forest", file: "My file" },
      ownNote: "From your device. It is never uploaded.",
      ownPick: "Choose an audio file from your device",
      ownClear: "Remove the file",
      ownBadFormat: "This file would not play: the browser does not know its format. Try MP3, M4A or WAV.",
      ownTooBig: "That file is too big (over 30 MB). Try a smaller one.",
      ownFailed: "The file opened but did not play. Try another one.",
      ownSaved: "The file is kept on your device and comes back if you reload the page.",
      volume: "Volume",
      blocked: "The browser blocked audio. Press the mood again.",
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
      roomTitle: "Room code",
      roomSub: "The same code on another device opens the same files and the same history.",
      copy: "Copy the code",
      copied: "Copied",
      devicesTitle: "Connected devices",
      devicesEmpty: "No devices connected yet.",
      deviceThis: "this device",
      deviceRevoke: "Stop",
      devicesRevokeAll: "Stop all the other devices",
      deviceFirst: (when: string) => `since ${when}`,
      deviceLast: (when: string) => `last used ${when}`,
      deviceRevoked: "That device is cut off.",
      devicesRevokedAll: "All the others are cut off. This device still works.",
      devicesFailed: "Could not load the devices.",
      rotate: "Change the room code",
      rotateAsk: "Everything in the room moves to a new code, and the old one stops opening anything. Continue?",
      rotateDone: "There is a new code. The old one opens nothing.",
      rotateFailed: "Could not change the code. Try again.",
      copyFailed: "The browser refused the copy. Select the code and copy it by hand.",
      switchTitle: "Open a room by code",
      switchPlaceholder: "Paste the code here",
      switchAction: "Open",
      switchBad: "That code is not valid. It is 24 letters and digits.",
      switchDone: "Room opened.",
      storageNote: "Files live on the server, not as a copy in your browser.",
    },
  },
} as const;

/* -------------------------------------------------------------------------- */
/* His own track                                                               */
/* -------------------------------------------------------------------------- */

export const OWN_MUSIC_MAX_BYTES = 30 * 1024 * 1024;
const OWN_DB = "khulwa-music";
const OWN_STORE = "files";
const OWN_KEY = "own-track";

function ownDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const request = indexedDB.open(OWN_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OWN_STORE)) db.createObjectStore(OWN_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

/** Kept on the device so a long session survives a reload. Never sent anywhere. */
export async function saveOwnMusic(name: string, blob: Blob): Promise<void> {
  const db = await ownDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(OWN_STORE, "readwrite");
    tx.objectStore(OWN_STORE).put({ name, blob }, OWN_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
  db.close();
}

export async function loadOwnMusic(): Promise<{ name: string; blob: Blob } | null> {
  const db = await ownDb();
  if (!db) return null;
  const stored = await new Promise<{ name?: string; blob?: Blob } | null>((resolve) => {
    const tx = db.transaction(OWN_STORE, "readonly");
    const request = tx.objectStore(OWN_STORE).get(OWN_KEY);
    request.onsuccess = () => resolve((request.result as { name?: string; blob?: Blob }) ?? null);
    request.onerror = () => resolve(null);
  });
  db.close();
  if (!stored?.blob) return null;
  return { name: stored.name ?? "track", blob: stored.blob };
}

export async function clearOwnMusic(): Promise<void> {
  const db = await ownDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(OWN_STORE, "readwrite");
    tx.objectStore(OWN_STORE).delete(OWN_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
  db.close();
}

/** Can this browser actually decode it? Asked before anything is stored. */
export async function canDecode(blob: Blob): Promise<boolean> {
  const Ctor =
    typeof window === "undefined"
      ? undefined
      : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return false;
  const context = new Ctor();
  try {
    await context.decodeAudioData(await blob.arrayBuffer());
    return true;
  } catch {
    return false;
  } finally {
    void context.close().catch(() => undefined);
  }
}
