/**
 * Counted nouns.
 *
 * Arabic agrees the noun with the number: one form for 1, a dual for 2, a
 * plural from 3 to 10, and the singular again from 11 up. English only needs a
 * singular and a plural. Both live here, so a count that is worked out from the
 * code is never pasted next to a noun that was typed by hand: "13 أدوات" cannot
 * happen again.
 */

export interface CountedForms {
  /** wording for 1 */
  one: string;
  /** wording for 2 */
  two: string;
  /** wording for 3 to 10 */
  few: string;
  /** wording for 11 and above */
  many: string;
}

/** Arabic noun agreement: 1، 2، 3–10، 11+. */
export function arCount(count: number, forms: CountedForms): string {
  const n = Math.abs(Math.trunc(count));
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const tail = n % 100;
  if (tail >= 3 && tail <= 10) return forms.few;
  return forms.many;
}

/**
 * A complete counted phrase in Arabic, digit included, except at two: the dual
 * already carries the number, so "ملفان" rather than "2 ملفان". A fraction
 * takes the singular, as Arabic does: "2.5 ساعة".
 */
export function arNumbered(count: number, forms: CountedForms): string {
  const value = Number(count);
  if (!Number.isFinite(value)) return "";
  if (!Number.isInteger(value)) return `${value} ${forms.many}`;
  if (Math.abs(value) === 2) return forms.two;
  return `${value} ${arCount(value, forms)}`;
}

/** The same phrase in English, where the digit always stays. */
export function enNumbered(count: number, one: string, other: string): string {
  return `${count} ${enCount(count, one, other)}`;
}

/** English agreement: singular only for exactly one. */
export function enCount(count: number, one: string, other: string): string {
  return Math.abs(count) === 1 ? one : other;
}

/** The counted phrases the site uses, so two pages cannot word them differently. */
export const counted = {
  toolsNoun: { one: "أداة", two: "أداتان", few: "أدوات", many: "أداة" },
  toolsLive: { one: "أداة تعمل", two: "أداتان تعملان", few: "أدوات تعمل", many: "أداة تعمل" },
  toolsReady: { one: "أداة جاهزة", two: "أداتان جاهزتان", few: "أدوات جاهزة", many: "أداة جاهزة" },
  toolsReadyNow: {
    one: "أداة جاهزة الآن",
    two: "أداتان جاهزتان الآن",
    few: "أدوات جاهزة الآن",
    many: "أداة جاهزة الآن",
  },
  sectionsNoun: { one: "قسم", two: "قسمان", few: "أقسام", many: "قسم" },
  sectionsLive: { one: "قسم يعمل", two: "قسمان يعملان", few: "أقسام تعمل", many: "قسم يعمل" },
  sectionsReady: { one: "قسم جاهز", two: "قسمان جاهزان", few: "أقسام جاهزة", many: "قسم جاهز" },
  pillars: { one: "ركيزة", two: "ركيزتان", few: "ركائز", many: "ركيزة" },
  languages: { one: "لغة كاملة", two: "لغتان كاملتان", few: "لغات كاملة", many: "لغة كاملة" },
  cards: { one: "بطاقة", two: "بطاقتان", few: "بطاقات", many: "بطاقة" },
  sessions: { one: "حصة", two: "حصتان", few: "حصص", many: "حصة" },
  days: { one: "يوم", two: "يومان", few: "أيام", many: "يوماً" },
  hours: { one: "ساعة", two: "ساعتان", few: "ساعات", many: "ساعة" },
  minutes: { one: "دقيقة", two: "دقيقتان", few: "دقائق", many: "دقيقة" },
  seconds: { one: "ثانية", two: "ثانيتان", few: "ثوان", many: "ثانية" },
  tasks: { one: "مهمة", two: "مهمتان", few: "مهام", many: "مهمة" },
  files: { one: "ملف", two: "ملفان", few: "ملفات", many: "ملفاً" },
  questions: { one: "سؤال", two: "سؤالان", few: "أسئلة", many: "سؤالاً" },
  points: { one: "نقطة", two: "نقطتان", few: "نقاط", many: "نقطة" },
  times: { one: "مرة", two: "مرتان", few: "مرات", many: "مرة" },
  courses: { one: "مساق", two: "مساقان", few: "مساقات", many: "مساقاً" },
  lines: { one: "سطر", two: "سطران", few: "أسطر", many: "سطراً" },
  exams: { one: "امتحان", two: "امتحانان", few: "امتحانات", many: "امتحاناً" },
  daysInARow: { one: "يوم واحد متتالٍ", two: "يومان متتاليان", few: "أيام متتالية", many: "يوماً متتالياً" },
} satisfies Record<string, CountedForms>;
