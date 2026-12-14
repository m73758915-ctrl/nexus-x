"use client";

/**
 * One line of feedback for the action the person just took.
 *
 * The text is written at the call site, in the person's language, so a save and
 * a delete never say the same thing. This module only carries it to the one
 * place it is drawn, and keeps a repeated failure from flickering.
 */

export type NoticeTone = "ok" | "error";

export interface NoticeItem {
  id: number;
  tone: NoticeTone;
  text: string;
}

type Listener = (item: NoticeItem | null) => void;

let current: NoticeItem | null = null;
let sequence = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener(current));
}

export function dismissNotice() {
  if (timer) clearTimeout(timer);
  timer = null;
  current = null;
  emit();
}

/**
 * Shows one message. The same message that is still on screen is not restarted,
 * so a save that fails on every keystroke does not strobe.
 */
export function notice(text: string, tone: NoticeTone = "ok", ttlMs?: number) {
  if (!text) return;
  if (current && current.text === text && current.tone === tone && timer) return;

  if (timer) clearTimeout(timer);
  current = { id: ++sequence, tone, text };
  emit();
  timer = setTimeout(() => {
    timer = null;
    current = null;
    emit();
  }, ttlMs ?? (tone === "error" ? 7000 : 3200));
}

export function subscribeNotice(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

function prefersArabic(): boolean {
  if (typeof document === "undefined") return false;
  return (document.documentElement.getAttribute("lang") ?? "").toLowerCase().startsWith("ar");
}

/** Storage is full or blocked: the work continues but will not survive a reload. */
export function noticeStorageFailed() {
  notice(
    prefersArabic()
      ? "تعذّر الحفظ في هذا المتصفح: المساحة ممتلئة أو التخزين محجوب. عملك مستمر، لكنه لن يبقى بعد إعادة التحميل."
      : "Could not save in this browser: storage is full or blocked. Your work continues, but it will not be kept after a reload.",
    "error",
  );
}

/** The clipboard refused the write, so the person needs the manual route. */
export function noticeCopyFailed() {
  notice(
    prefersArabic()
      ? "تعذّر النسخ من المتصفح. حدّد النص وانسخه يدوياً."
      : "The browser refused the copy. Select the text and copy it by hand.",
    "error",
  );
}
