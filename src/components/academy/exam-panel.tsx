"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Award, Check, Info, Loader2, RotateCcw, Share2, Sparkles, Trophy, Upload, X } from "lucide-react";
import { ChatMarkdown } from "@/components/ai/chat-markdown";
import { useI18n } from "@/components/providers/i18n-provider";
import { awardXp, levelInfo, readXp } from "@/lib/xp/store";
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import { arNumbered, counted, enNumbered } from "@/lib/i18n/plural";
import { cn } from "@/lib/utils/cn";
import { ShareDialog } from "@/components/share/share-dialog";
import type { SharePayload } from "@/lib/share/link";
import {
  DIFFICULTIES,
  examBadges,
  gradeExam,
  paperId,
  readExamRuns,
  saveExamRun,
  scoreExam,
  subjectBadges,
  type ExamDifficulty,
  type ExamBadgeId,
  type ExamPaper,
  type ExamQuestion,
  type ExamRun,
  type ExamScore,
} from "@/lib/academy/exam";

const MIN_CHARS = 80;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
const MAX_BYTES = 6 * 1024 * 1024;

const text = {
  ar: {
    title: "امتحان من مادتك",
    sub: "الصق مادة أو ارفع ملفاً، فيكتب الموقع امتحاناً من نفس المادة، تحلّه سؤالاً سؤالاً وتأخذ نقاطه.",
    privacy:
      "الملف الذي تختاره يُرفع إلى خادم الموقع ويُرسل إلى Gemini لقراءة نصه، ثم يُرسل النص إلى Gemini أيضاً ليكتب الامتحان. الموقع لا يحفظ الملف ولا النص ولا الامتحان، وGoogle قد تحتفظ بالطلب مدة تحددها سياستها الخاصة.",
    limits: "الحد الأقصى للملف 6 ميغابايت، بصيغة JPG أو PNG أو WEBP أو PDF، ويُقرأ ملف PDF كاملاً صفحة بعد صفحة حتى 40000 حرف.",
    uploadTitle: "ارفع صورة أو PDF",
    uploadHint: "اسحب الملف هنا أو اضغط للاختيار — يُقرأ النص ويُوضع في الصندوق لتراجعه قبل الامتحان.",
    extracting: "جارٍ استخراج النص… قد يأخذ نصف دقيقة.",
    placeholder: "الصق مادة المحاضرة هنا، أو ارفع صورة أو PDF فوقها.",
    generate: "أنشئ الامتحان",
    generating: "جارٍ كتابة الأسئلة… قد يأخذ نصف دقيقة.",
    tooShort: "اكتب 80 حرفاً على الأقل من المادة ليُبنى الامتحان منها.",
    pasteInstead: "الصق نص المادة في الصندوق تحت، فيعمل الامتحان من النص بدون ملف.",
    failed: "تعذّر إنشاء الامتحان الآن. المادة باقية كما هي، وأعد المحاولة بعد قليل.",
    offline: "لا اتصال الآن. إنشاء الامتحان يحتاج اتصالاً، والمادة باقية في الصندوق.",
    untitled: "امتحان من مادتك",
    question: "سؤال",
    of: "من",
    next: "السؤال التالي",
    showResult: "أظهر النتيجة",
    right: "صحيح.",
    wrong: "ليس صحيحاً.",
    theAnswer: "الجواب الصحيح:",
    scoreTitle: "نتيجتك",
    percent: "النسبة",
    gained: (points: string) => `أُضيفت ${points} إلى سجل نقاطك.`,
    difficultyTitle: "مستوى الامتحان",
    difficulties: { easy: "سهل", medium: "متوسط", hard: "صعب" } as Record<ExamDifficulty, string>,
    questionsFor: (count: string) => `${count} أسئلة`,
    rows: {
      correct: (count: string, base: string) => `${count} صحيحة × 10`,
      base: (base: string) => `${base} XP`,
      fail: "أقل من 50٪ — تُحتسب المحاولة بنصف النقاط",
      bonus: "مكافأة النجاح (50٪ أو أكثر)",
      level: (name: string, factor: string) => `مضاعف المستوى ${name} × ${factor}`,
      silver: "فضي: 80٪ أو أكثر × 2",
      repeat: (runs: string) => `إعادة لنفس الامتحان (${runs} سابقة)`,
      total: "المجموع",
    },
    toNextXp: (points: string) => `باقي ${points} XP للمستوى الجاي`,
    share: "شارك نتيجتك",
    tiers: { bronze: "برونزي", silver: "فضي", gold: "درجة كاملة", mastery: "إتقان المادة" },
    noGain: "لا نقاط لهذه المحاولة. المحاولة الأولى هي التي تُحسب.",
    perfect: "كل الأسئلة صحيحة. امتحان كامل.",
    wrongTitle: "الأسئلة التي أخطأت فيها",
    yourAnswer: "جوابك",
    rightAnswer: "الصحيح",
    why: "السبب",
    retry: "أعد المحاولة",
    again: "امتحان جديد من نفس المادة",
    fresh: "مادة جديدة",
    backToMaterial: "رجوع إلى المادة",
    levelTitle: "مستواك",
    level: (n: string) => `المستوى ${n}`,
    toNext: (n: string, l: string) => `${n} نقطة إلى المستوى ${l}`,
    streak: (days: string) => `سلسلة ${days}`,
    streakNone: "أول يوم في السلسلة — عد غداً لتكملها.",
    total: "مجموع نقاطك",
    recordTitle: "سجل الامتحانات",
    recordEmpty: "لا امتحان مكتمل بعد. أول امتحان تسلّمه يظهر هنا بعلامته.",
    recordNote: "محفوظ في هذا المتصفح فقط.",
    subjectsTitle: "أوسمة المواد",
    subjectsEmpty: "كل مادة تُكمل فيها امتحاناً تفتح وسامها هنا.",
    subjectNote: (exams: string, best: string) => `${exams} · أفضل نتيجة ${best}`,
    badges: {
      first: "أول امتحان",
      perfect: "امتحان كامل",
      sharp: "ثلاثة امتحانات 80٪ أو أكثر",
      five: "خمسة امتحانات",
      week: "سبعة أيام متتالية",
    } as Record<ExamBadgeId, string>,
    locked: "لم يُفتح بعد",
    errors: {
      rate_limited: "طلبات كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.",
      daily_limit: "وصلت إلى الحد اليومي لإنشاء الامتحانات. جرّب غداً.",
      all_ai_unavailable: "الذكاء الاصطناعي غير متاح الآن. جرّب لاحقاً.",
      provider_quota: "وصل Gemini إلى حد الاستخدام. جرّب لاحقاً.",
      not_configured: "إنشاء الامتحانات غير متاح الآن على هذا الخادم.",
      blocked: "رُفضت المادة من فلتر المحتوى.",
      forbidden: "هذا الطلب لم يأتِ من الموقع نفسه، فتم رفضه.",
      upstream: "تعذّر الوصول إلى Gemini الآن. أعد المحاولة بعد قليل.",
      empty_reply: "وصل رد غير صالح من Gemini. أعد المحاولة.",
      bad_request: "تعذّر قراءة الطلب. أعد المحاولة.",
      too_long: "المادة أطول من الحد. اختصرها إلى 40000 حرف.",
    } as Record<string, string>,
  },
  en: {
    title: "An exam from your own material",
    sub: "Paste material or upload a file, and the site writes an exam from it. Take it one question at a time and keep the points.",
    privacy:
      "A file you choose is uploaded to this site's server and sent to Google's Gemini to read its text, then that text goes to Gemini again to write the exam. This site keeps neither the file, the text nor the exam, and Google may keep the request for as long as its own policy allows.",
    limits: "Up to 6 MB per file, as a JPG, PNG, WEBP image or a PDF. A PDF is read page by page to the end, up to 40,000 characters.",
    uploadTitle: "Upload an image or PDF",
    uploadHint: "Drop a file here or click to choose — the text is read and placed in the box for you to review first.",
    extracting: "Extracting the text… this can take half a minute.",
    placeholder: "Paste your lecture material here, or upload an image or PDF above.",
    generate: "Build the exam",
    generating: "Writing the questions… this can take half a minute.",
    tooShort: "Write at least 80 characters of material to build an exam from.",
    pasteInstead: "Paste the material into the box below instead; the exam works from the text without a file.",
    failed: "The exam could not be built right now. Your material is untouched; try again shortly.",
    offline: "No connection right now. Building an exam needs one; your material is still in the box.",
    untitled: "An exam from your material",
    question: "Question",
    of: "of",
    next: "Next question",
    showResult: "Show the result",
    right: "Correct.",
    wrong: "Not quite.",
    theAnswer: "The right answer:",
    scoreTitle: "Your score",
    percent: "Share",
    gained: (points: string) => `${points} added to your points record.`,
    difficultyTitle: "Exam level",
    difficulties: { easy: "Easy", medium: "Medium", hard: "Hard" } as Record<ExamDifficulty, string>,
    questionsFor: (count: string) => `${count} questions`,
    rows: {
      correct: (count: string, base: string) => `${count} right × 10`,
      base: (base: string) => `${base} XP`,
      fail: "Below 50% — this attempt counts at half",
      bonus: "Pass bonus (50% or more)",
      level: (name: string, factor: string) => `${name} level × ${factor}`,
      silver: "Silver: 80% or more × 2",
      repeat: (runs: string) => `Repeat of the same exam (${runs} before)`,
      total: "Total",
    },
    toNextXp: (points: string) => `${points} XP to the next level`,
    share: "Share your result",
    tiers: { bronze: "Bronze", silver: "Silver", gold: "Full marks", mastery: "Subject mastered" },
    noGain: "No points for this attempt. The first attempt is the one that counts.",
    perfect: "Every answer right. A perfect exam.",
    wrongTitle: "The ones you missed",
    yourAnswer: "Your answer",
    rightAnswer: "Correct",
    why: "Why",
    retry: "Try again",
    again: "A new exam from the same material",
    fresh: "New material",
    backToMaterial: "Back to the material",
    levelTitle: "Your level",
    level: (n: string) => `Level ${n}`,
    toNext: (n: string, l: string) => `${n} points to level ${l}`,
    streak: (days: string) => `${days} in a row`,
    streakNone: "Day one of the streak. Come back tomorrow to keep it.",
    total: "Your points",
    recordTitle: "Exam record",
    recordEmpty: "No finished exam yet. The first one you submit appears here with its score.",
    recordNote: "Kept in this browser only.",
    subjectsTitle: "Subject badges",
    subjectsEmpty: "Every subject you finish an exam in opens its badge here.",
    subjectNote: (exams: string, best: string) => `${exams} · best ${best}`,
    badges: {
      first: "First exam",
      perfect: "A perfect exam",
      sharp: "Three exams at 80% or more",
      five: "Five exams",
      week: "Seven days in a row",
    } as Record<ExamBadgeId, string>,
    locked: "Not yet",
    errors: {
      rate_limited: "Too many requests in a row. Wait a minute and try again.",
      daily_limit: "You reached the daily limit for building exams. Try tomorrow.",
      all_ai_unavailable: "AI is unavailable right now. Try again later.",
      provider_quota: "Gemini reached its usage limit. Try again later.",
      not_configured: "Building exams is unavailable on this server right now.",
      blocked: "The material was refused by the content filter.",
      forbidden: "That request did not come from this site, so it was rejected.",
      upstream: "Could not reach Gemini right now. Try again shortly.",
      empty_reply: "Gemini sent an unusable reply. Try again.",
      bad_request: "That request could not be read. Try again.",
      too_long: "The material is over the limit. Trim it to 40,000 characters.",
    } as Record<string, string>,
  },
};

/** A rank name follows the level: two levels each, then the last one holds. */
const RANKS = {
  ar: ["مبتدئ", "متعلّم", "متقدّم", "خبير", "أستاذ"],
  en: ["Starter", "Learner", "Advanced", "Expert", "Master"],
};

const rankName = (level: number, lang: "ar" | "en") =>
  RANKS[lang][Math.min(RANKS[lang].length - 1, Math.max(0, Math.floor((level - 1) / 2)))];

/** One quiet burst of dots behind the score. No sound, no countdown, nothing to dismiss. */
const CELEBRATION_CSS = `
@keyframes nx-exam-pop { 0% { opacity: 0; transform: scale(0.86); } 60% { opacity: 1; transform: scale(1.02); } 100% { opacity: 1; transform: scale(1); } }
@keyframes nx-exam-spark { 0% { opacity: 0; transform: translate(0, 0) scale(0.4); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1); } }
.nx-exam-score { animation: nx-exam-pop 420ms ease-out both; }
.nx-exam-spark { animation: nx-exam-spark 900ms ease-out both; }
@media (prefers-reduced-motion: reduce) { .nx-exam-score, .nx-exam-spark { animation: none; } }
`;

interface ExamPanelProps {
  source: string;
  onSource: (value: string) => void;
  extracting: boolean;
  extractError: string | null;
  extractNote: string | null;
  onFile: (file: File) => void;
}

/**
 * The exam tab of the Academy.
 *
 * It shares the material box with the card tabs, so whatever the person pasted
 * or uploaded there is already here. The paper is written by the site's own
 * Gemini route, then taken one question at a time: pick an answer, see at once
 * whether it is right and why, and move on. The score at the end feeds the same
 * local XP ledger the rest of the site uses, so the level, the streak and the
 * subject badges all move with it.
 */
export function ExamPanel({ source, onSource, extracting, extractError, extractNote, onFile }: ExamPanelProps) {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];

  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<{
    outcome: ReturnType<typeof gradeExam>;
    score: ExamScore;
    gained: number;
    level: ReturnType<typeof levelInfo>;
    streak: number;
    total: number;
  } | null>(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<ExamRun[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [difficulty, setDifficulty] = useState<ExamDifficulty>("medium");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRuns(readExamRuns());
    setStreakDays(readXp().streakDays);
    setLoaded(true);
  }, []);

  const material = source.trim();
  const [streakDays, setStreakDays] = useState(0);
  const badges = useMemo(() => examBadges(runs, streakDays), [runs, streakDays]);
  const subjects = useMemo(() => subjectBadges(runs), [runs]);

  const questionsPhrase = (count: number) =>
    lang === "ar" ? arNumbered(count, counted.questions) : enNumbered(count, "question", "questions");
  const examsPhrase = (count: number) =>
    lang === "ar" ? arNumbered(count, counted.exams) : enNumbered(count, "exam", "exams");
  const daysPhrase = (count: number) =>
    lang === "ar" ? arNumbered(count, counted.daysInARow) : enNumbered(count, "day in a row", "days in a row");
  const pct = lang === "ar" ? "٪" : "%";
  const share = (correct: number, total: number) => (total > 0 ? Math.round((correct / total) * 100) : 0);

  const generate = useCallback(async () => {
    if (material.length < MIN_CHARS) {
      setError(L.tooShort);
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    setPaper(null);
    setAnswers([]);
    setStep(0);
    setCelebrate(false);
    try {
      const response = await fetch("/api/ai/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: material, lang, difficulty }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        title?: string;
        questions?: ExamQuestion[];
        error?: string;
      };

      const questions = Array.isArray(payload.questions)
        ? payload.questions
            .filter(
              (row) =>
                row &&
                typeof row.q === "string" &&
                row.q.trim().length > 0 &&
                Array.isArray(row.options) &&
                row.options.length === 4 &&
                Number.isInteger(row.correct) &&
                row.correct >= 0 &&
                row.correct < 4,
            )
            .map((row) => ({
              q: row.q.trim(),
              options: row.options.map((option) => String(option)),
              correct: row.correct,
              why: typeof row.why === "string" ? row.why.trim() : "",
            }))
        : [];

      if (!response.ok || questions.length < 4) {
        const code = payload.error ?? "";
        setError(L.errors[code] ?? L.failed);
        return;
      }

      setPaper({
        id: paperId(),
        title: (payload.title ?? "").trim() || L.untitled,
        questions,
        createdAt: Date.now(),
      });
      setAnswers(questions.map(() => -1));
      setStep(0);
    } catch {
      setError(L.offline);
    } finally {
      setBusy(false);
    }
  }, [L, difficulty, lang, material]);

  const answer = (questionIndex: number, optionIndex: number) => {
    setAnswers((current) => {
      if (current[questionIndex] >= 0) return current;
      const next = [...current];
      next[questionIndex] = optionIndex;
      return next;
    });
  };

  const finish = (current: ExamPaper, given: number[]) => {
    const outcome = gradeExam(current, given);
    const priorRuns = runs.filter((run) => run.id === current.id).length;
    const score = scoreExam(outcome.correct, outcome.total, difficulty, priorRuns);

    // The ledger only ever adds: a weaker attempt earns less, it never takes
    // back points the person already has.
    const before = readXp().total;
    if (score.points > 0) awardXp("exam", score.points);
    const after = readXp();
    const gained = after.total - before;

    const record = saveExamRun({
      id: current.id,
      title: current.title,
      at: Date.now(),
      total: outcome.total,
      correct: outcome.correct,
      points: score.points,
    });
    setRuns(record.runs);
    setStreakDays(after.streakDays);
    if (!record.saved) noticeStorageFailed();

    setResult({
      outcome,
      score,
      gained,
      level: levelInfo(after.total),
      streak: after.streakDays,
      total: after.total,
    });
    setCelebrate(true);
    if (gained > 0) notice(L.gained(`${formatNumber(gained)} XP`));
  };

  const resetPaper = (clearMaterial: boolean) => {
    setPaper(null);
    setAnswers([]);
    setStep(0);
    setResult(null);
    setError(null);
    setCelebrate(false);
    if (clearMaterial) onSource("");
  };

  const current = paper && !result ? paper.questions[step] : null;
  const chosen = current ? answers[step] : -1;
  const answered = chosen !== undefined && chosen >= 0;
  const lastStep = paper ? step >= paper.questions.length - 1 : false;

  return (
    <div className="flex flex-col gap-3">
      <style>{CELEBRATION_CSS}</style>

      {result && paper ? (
        <div className="relative overflow-hidden rounded-xl border border-line bg-main/[0.02] p-3">
          {celebrate && result.outcome.wrong.length <= 2 ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {Array.from({ length: 12 }).map((_, index) => {
                const angle = (index / 12) * Math.PI * 2;
                const distance = 70 + (index % 3) * 26;
                return (
                  <span
                    key={index}
                    className="nx-exam-spark absolute start-1/2 top-14 size-1.5 rounded-full bg-accent"
                    style={{
                      ["--dx" as string]: `${Math.cos(angle) * distance}px`,
                      ["--dy" as string]: `${Math.sin(angle) * distance}px`,
                      animationDelay: `${index * 24}ms`,
                    }}
                  />
                );
              })}
            </div>
          ) : null}

          <div className="relative flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.scoreTitle}</p>
              <p dir="ltr" className="nx-exam-score tabular mt-1 text-3xl font-bold leading-none text-main">
                {formatNumber(result.outcome.correct)} / {formatNumber(result.outcome.total)}
              </p>
              <p dir="ltr" className="tabular mt-1 text-[12px] text-muted">
                {L.percent}: {formatNumber(result.outcome.percent)}{pct}
              </p>
            </div>
            <div className="min-w-0 max-w-[46ch]">
              <p dir="ltr" className="tabular text-[13px] font-semibold text-ok">
                {result.gained > 0 ? `+${formatNumber(result.gained)} XP` : L.noGain}
              </p>
              <dl className="mt-1 flex flex-col gap-0.5 text-[12px] leading-relaxed">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-soft">{L.rows.correct(formatNumber(result.score.correct), formatNumber(result.score.base))}</dt>
                  <dd dir="ltr" className="tabular text-muted">{formatNumber(result.score.base)} XP</dd>
                </div>
                {result.score.failFactor < 1 ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-warn">{L.rows.fail}</dt>
                    <dd dir="ltr" className="tabular text-warn">× {formatNumber(result.score.failFactor)}</dd>
                  </div>
                ) : null}
                {result.score.bonus > 0 ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-soft">{L.rows.bonus}</dt>
                    <dd dir="ltr" className="tabular text-ok">+ {formatNumber(result.score.bonus)} XP</dd>
                  </div>
                ) : null}
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-soft">{L.rows.level(L.difficulties[difficulty], formatNumber(result.score.difficulty))}</dt>
                  <dd dir="ltr" className="tabular text-muted">× {formatNumber(result.score.difficulty)}</dd>
                </div>
                {result.score.repeat < 1 ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-soft">{L.rows.repeat(formatNumber(result.score.priorRuns))}</dt>
                    <dd dir="ltr" className="tabular text-warn">× {formatNumber(result.score.repeat)}</dd>
                  </div>
                ) : null}
                {result.score.silver > 1 ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-soft">{L.rows.silver}</dt>
                    <dd dir="ltr" className="tabular text-main">× {formatNumber(result.score.silver)}</dd>
                  </div>
                ) : null}
                <div className="flex items-baseline justify-between gap-3 border-t border-line pt-0.5">
                  <dt className="font-semibold text-main">{L.rows.total}</dt>
                  <dd dir="ltr" className="tabular font-semibold text-main">{formatNumber(result.score.points)} XP</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-main/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-3 to-accent-2 transition-[width] duration-700"
              style={{ width: `${Math.max(2, result.outcome.percent)}%` }}
            />
          </div>

          <div className="relative mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-panel px-3 py-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.levelTitle}</p>
                <p className="text-[12px] font-semibold text-accent">{rankName(result.level.level, lang)}</p>
              </div>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="tabular text-lg font-bold leading-none text-main">{L.level(formatNumber(result.level.level))}</span>
                <span dir="ltr" className="tabular text-[12px] text-muted">
                  {formatNumber(result.level.into)} / {formatNumber(result.level.span)}
                </span>
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-main/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-700"
                  style={{ width: `${Math.max(2, Math.round(result.level.progress * 100))}%` }}
                />
              </div>
              <p dir="ltr" className="tabular mt-1.5 text-[12px] text-soft">
                {L.toNextXp(formatNumber(result.level.toNext))}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-panel px-3 py-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.total}</p>
              <p dir="ltr" className="tabular mt-1 text-lg font-bold leading-none text-main">
                {formatNumber(result.total)}
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-soft">
                {result.streak > 1 ? L.streak(daysPhrase(result.streak)) : L.streakNone}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {result.score.passed ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warn/40 bg-warn/[0.08] px-1.5 py-0.5 text-[12px] text-main">
                    <Award className="size-2.5 text-warn" />
                    {L.tiers.bronze}
                  </span>
                ) : null}
                {result.score.silver ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-main/[0.06] px-1.5 py-0.5 text-[12px] text-main">
                    <Award className="size-2.5 text-muted" />
                    {L.tiers.silver}
                  </span>
                ) : null}
                {result.score.perfect ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/45 bg-accent/[0.1] px-1.5 py-0.5 text-[12px] text-main">
                    <Trophy className="size-2.5 text-accent" />
                    {L.tiers.gold}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <p className="relative mt-3 text-[13px] font-semibold text-main">
            {result.outcome.wrong.length === 0 ? L.perfect : L.wrongTitle}
          </p>

          {result.outcome.wrong.length > 0 ? (
            <ol className="relative mt-1.5 flex flex-col gap-2">
              {result.outcome.wrong.map((index) => {
                const question = paper.questions[index];
                const mine = answers[index];
                return (
                  <li key={`w${index}`} className="rounded-xl border border-line bg-panel px-3 py-2">
                    <div dir="auto" className="text-[12.5px] font-medium leading-relaxed text-main">
                      <span className="tabular me-1 text-soft">{formatNumber(index + 1)}.</span>
                      <ChatMarkdown text={question.q} />
                    </div>
                    <div dir="auto" className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-danger">
                      <X className="mt-0.5 size-3 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="text-soft">{L.yourAnswer}: </span>
                        {mine >= 0 ? <ChatMarkdown text={question.options[mine]} /> : <span>—</span>}
                      </div>
                    </div>
                    <div dir="auto" className="mt-1 flex items-start gap-1.5 text-[12px] leading-relaxed text-ok">
                      <Check className="mt-0.5 size-3 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="text-soft">{L.rightAnswer}: </span>
                        <ChatMarkdown text={question.options[question.correct]} />
                      </div>
                    </div>
                    {question.why ? (
                      <div dir="auto" className="mt-1 text-[12px] leading-relaxed text-muted">
                        <span className="text-soft">{L.why}: </span>
                        <ChatMarkdown text={question.why} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : null}

          <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAnswers(paper.questions.map(() => -1));
                setStep(0);
                setResult(null);
                setCelebrate(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-muted transition hover:border-line-strong hover:text-main"
            >
              <RotateCcw className="size-3.5" />
              {L.retry}
            </button>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-muted transition hover:border-line-strong hover:text-main disabled:opacity-40"
            >
              <Sparkles className="size-3.5" />
              {L.again}
            </button>
            <button
              type="button"
              onClick={() =>
                setSharePayload({
                  v: 1,
                  kind: "exam",
                  title: paper.title,
                  correct: result.outcome.correct,
                  total: result.outcome.total,
                  percent: result.outcome.percent,
                  points: result.score.points,
                  level: result.level.level,
                  rank: rankName(result.level.level, lang),
                  streak: result.streak,
                })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-accent/40 bg-accent/[0.08] px-3 py-2 text-[12px] font-semibold text-main transition hover:border-accent"
            >
              <Share2 className="size-3.5" />
              {L.share}
            </button>
            <button
              type="button"
              onClick={() => resetPaper(true)}
              className="ms-auto inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-soft transition hover:text-danger"
            >
              {L.fresh}
            </button>
          </div>
        </div>
      ) : null}

      {paper && current && !result ? (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13px] font-semibold text-main">{paper.title}</p>
            <span className="tabular ms-auto text-[12px] text-muted">
              {L.question} {formatNumber(step + 1)} {L.of} {formatNumber(paper.questions.length)}
            </span>
          </div>

          <div className="mt-1.5 flex gap-1" aria-hidden="true">
            {paper.questions.map((_, index) => (
              <span
                key={`p${index}`}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors",
                  index < step ? "bg-accent/70" : index === step ? "bg-accent" : "bg-main/[0.08]",
                )}
              />
            ))}
          </div>

          <div className="mt-2 rounded-xl border border-line bg-main/[0.02] px-3 py-2.5">
            <div dir="auto" className="flex items-start gap-1.5 text-[13px] font-medium leading-relaxed text-main">
              <span className="tabular shrink-0 text-soft">{formatNumber(step + 1)}.</span>
              <div className="min-w-0 flex-1">
                <ChatMarkdown text={current.q} />
              </div>
            </div>

            <div className="mt-2 flex flex-col gap-1">
              {current.options.map((option, optionIndex) => {
                const isChosen = chosen === optionIndex;
                const isRight = optionIndex === current.correct;
                const settled = answered;
                return (
                  <label
                    key={`o${optionIndex}`}
                    className={cn(
                      "flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 transition",
                      !settled && isChosen && "border-accent/60 bg-accent/[0.1]",
                      !settled && !isChosen && "border-line bg-panel hover:border-line-strong",
                      settled && isRight && "border-ok/50 bg-ok/[0.1]",
                      settled && !isRight && isChosen && "border-danger/50 bg-danger/[0.1]",
                      settled && !isRight && !isChosen && "border-line bg-panel opacity-70",
                    )}
                  >
                    <input
                      type="radio"
                      name={`exam-${paper.id}-${step}`}
                      className="sr-only"
                      checked={isChosen}
                      disabled={settled}
                      onChange={() => answer(step, optionIndex)}
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1 grid size-3.5 shrink-0 place-items-center rounded-full border",
                        settled && isRight
                          ? "border-ok text-ok"
                          : settled && isChosen
                            ? "border-danger text-danger"
                            : isChosen
                              ? "border-accent text-accent"
                              : "border-line-strong text-transparent",
                      )}
                    >
                      {settled && isRight ? (
                        <Check className="size-2.5" />
                      ) : settled && isChosen ? (
                        <X className="size-2.5" />
                      ) : (
                        <span className={cn("size-1.5 rounded-full", isChosen ? "bg-accent" : "bg-transparent")} />
                      )}
                    </span>
                    <div dir="auto" className="min-w-0 flex-1 text-[12px] leading-relaxed text-main">
                      <ChatMarkdown text={option} />
                    </div>
                  </label>
                );
              })}
            </div>

            {answered ? (
              <div
                dir="auto"
                className={cn(
                  "mt-2 rounded-lg border px-2.5 py-2 text-[12px] leading-relaxed",
                  chosen === current.correct
                    ? "border-ok/35 bg-ok/[0.08] text-main"
                    : "border-danger/35 bg-danger/[0.08] text-main",
                )}
              >
                <p className="font-semibold text-main">{chosen === current.correct ? L.right : L.wrong}</p>
                {chosen !== current.correct ? (
                  <div className="mt-1 text-muted">
                    <span className="text-soft">{L.theAnswer} </span>
                    <ChatMarkdown text={current.options[current.correct]} />
                  </div>
                ) : null}
                {current.why ? (
                  <div className="mt-1 text-muted">
                    <span className="text-soft">{L.why}: </span>
                    <ChatMarkdown text={current.why} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (lastStep) finish(paper, answers);
                else setStep((value) => value + 1);
              }}
              disabled={!answered}
              className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 py-2 text-[12px] font-semibold transition disabled:opacity-40"
            >
              {lastStep ? <Trophy className="size-3.5" /> : null}
              {lastStep ? L.showResult : L.next}
              {lastStep ? null : <ArrowLeft className="size-3.5 ltr:hidden" />}
              {lastStep ? null : <ArrowRight className="size-3.5 rtl:hidden" />}
            </button>
            <button
              type="button"
              onClick={() => resetPaper(false)}
              className="ms-auto inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-soft transition hover:text-main"
            >
              {L.backToMaterial}
            </button>
          </div>
        </div>
      ) : null}

      {!paper || result ? (
        <div>
          <p className="text-[13px] font-semibold text-main">{L.title}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-soft">{L.sub}</p>

          <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-accent/35 bg-accent/[0.07] px-2.5 py-1.5 text-[12px] leading-relaxed text-muted">
            <Info className="mt-0.5 size-3 shrink-0 text-accent" />
            {L.privacy}
          </p>

          <div
            role="button"
            tabIndex={0}
            aria-label={L.uploadTitle}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") fileRef.current?.click();
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files?.[0];
              if (file && ACCEPTED.includes(file.type) && file.size <= MAX_BYTES) onFile(file);
            }}
            className={cn(
              "mt-2 cursor-pointer border-b border-dashed border-line-strong p-3 text-center transition",
              dragging ? "border-accent/60 bg-accent/[0.06]" : "bg-main/[0.02] hover:border-accent/50",
              extracting && "pointer-events-none opacity-70",
            )}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onFile(file);
              }}
            />
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-main">
              {extracting ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              {extracting ? L.extracting : L.uploadTitle}
            </span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-soft">{L.uploadHint}</span>
          </div>

          <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-line bg-main/[0.02] px-2.5 py-1.5 text-[12px] leading-relaxed text-soft">
            <Info className="mt-0.5 size-3 shrink-0 text-warn" />
            {L.limits}
          </p>

          {extractError ? (
            <div className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[12px] leading-relaxed text-danger">
              <p>{extractError}</p>
              <p className="mt-1 text-muted">{L.pasteInstead}</p>
            </div>
          ) : null}
          {extractNote && !extractError ? <p className="mt-2 text-[12px] text-soft">{extractNote}</p> : null}

          <textarea
            value={source}
            onChange={(event) => onSource(event.target.value)}
            placeholder={L.placeholder}
            dir="auto"
            className="nx-input nx-textarea mt-2 min-h-[140px] text-[12.5px]"
            aria-label={L.title}
          />

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold text-soft">{L.difficultyTitle}</span>
            <div role="group" aria-label={L.difficultyTitle} className="inline-flex gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
              {(["easy", "medium", "hard"] as ExamDifficulty[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={difficulty === level}
                  onClick={() => setDifficulty(level)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[12px] font-medium transition",
                    difficulty === level ? "bg-gradient-to-r from-accent/25 to-accent-2/20 text-main" : "text-muted hover:text-main",
                  )}
                >
                  {L.difficulties[level]}
                </button>
              ))}
            </div>
            <span className="tabular text-[12px] text-soft">
              {L.questionsFor(formatNumber(DIFFICULTIES[difficulty].questions))}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void generate()}
              disabled={busy || material.length < MIN_CHARS}
              className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 py-2 text-[12px] font-semibold transition disabled:opacity-40"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              {busy ? L.generating : L.generate}
            </button>
            <span dir="ltr" className="tabular text-[12px] text-soft">
              {formatNumber(material.length)} / {formatNumber(40000)}
            </span>
          </div>

          {error ? (
            <p className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[12px] leading-relaxed text-danger">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.recordTitle}</p>
          {runs.length > 0 ? <span className="tabular text-[12px] text-soft">{examsPhrase(runs.length)}</span> : null}
          <span className="ms-auto text-[12px] text-soft">{L.recordNote}</span>
        </div>

        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {badges.map((badge) => (
            <span
              key={badge.id}
              title={badge.earned ? L.badges[badge.id] : L.locked}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px]",
                badge.earned
                  ? "border-accent/40 bg-accent/[0.08] text-main"
                  : "border-line bg-main/[0.02] text-soft opacity-70",
              )}
            >
              <Award className={cn("size-3", badge.earned ? "text-accent" : "text-soft")} />
              {L.badges[badge.id]}
            </span>
          ))}
        </div>

        <p className="mt-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.subjectsTitle}</p>
        {subjects.length === 0 ? (
          <p className="mt-1 text-[12px] leading-relaxed text-soft">{L.subjectsEmpty}</p>
        ) : (
          <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
            {subjects.map((subject) => (
              <div key={subject.title} className="rounded-xl border border-line bg-main/[0.02] px-2.5 py-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border",
                      subject.gold
                        ? "border-accent/50 bg-accent/[0.12] text-accent"
                        : subject.bronze
                          ? "border-warn/40 bg-warn/[0.08] text-warn"
                          : "border-line text-soft",
                    )}
                  >
                    <Trophy className="size-3" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-main">{subject.title}</p>
                    <p className="tabular text-[12px] text-soft">
                      {L.subjectNote(examsPhrase(subject.count), `${formatNumber(subject.best)}${pct}`)}
                    </p>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {([
                    ["bronze", subject.bronze],
                    ["silver", subject.silver],
                    ["gold", subject.gold],
                    ["mastery", subject.mastery],
                  ] as const).map(([tier, earned]) => (
                    <span
                      key={tier}
                      title={earned ? L.tiers[tier] : L.locked}
                      className={cn(
                        "rounded-full border px-1.5 py-0.5 text-[12px]",
                        earned ? "border-accent/40 bg-accent/[0.08] text-main" : "border-line text-soft opacity-60",
                      )}
                    >
                      {L.tiers[tier]}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loaded ? null : runs.length === 0 ? (
          <p className="mt-2 text-[12px] leading-relaxed text-soft">{L.recordEmpty}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line border-t border-line">
            {runs.slice(0, 5).map((run) => (
              <li key={`${run.id}-${run.at}`} className="flex flex-wrap items-baseline gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate text-[12px] text-main">{run.title || L.untitled}</span>
                <span dir="ltr" className="tabular text-[12px] font-semibold text-muted">
                  {formatNumber(run.correct)} / {formatNumber(run.total)} · {formatNumber(share(run.correct, run.total))}
                  {pct}
                </span>
                <span className="tabular text-[12px] text-soft">
                  {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-US", {
                    day: "numeric",
                    month: "short",
                  }).format(new Date(run.at))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ShareDialog payload={sharePayload} onClose={() => setSharePayload(null)} />
    </div>
  );
}
