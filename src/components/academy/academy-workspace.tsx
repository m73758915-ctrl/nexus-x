"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Info, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ACADEMY_STORAGE_KEY, parseCards, type Flashcard } from "@/lib/academy/flashcards";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    tabs: { build: "إنشاء البطاقات", study: "مراجعة" },
    buildTitle: "الصق مادة المذاكرة",
    buildSub: "كل سطر بطاقة: المصطلح — التعريف. الفاصل شرطة أو Tab أو = أو نقطتان.",
    placeholder: "مثال:\nالتفاضل — دراسة معدل التغيّر\nالنهايات — القيمة التي يقترب منها التابع",
    generate: "أنشئ البطاقات",
    skipped: "أسطر لم تُقرأ (بلا فاصل)",
    saved: "بطاقة جاهزة",
    clearAll: "حذف كل البطاقات",
    studyEmpty: "أضف بطاقات أولاً من تبويب «إنشاء البطاقات».",
    flip: "اقلب البطاقة",
    next: "التالية",
    prev: "السابقة",
    known: "أعرفها",
    unknown: "راجعها لاحقاً",
    progress: "التقدّم",
    knownCount: "محفوظة",
    resetProgress: "إعادة التقدّم",
    front: "السؤال",
    back: "الجواب",
    missingTitle: "ما ليس موجوداً بعد، ولماذا",
    missing: [
      "توليد الأسئلة والملخصات بالذكاء الاصطناعي — يحتاج مفتاح Gemini على الخادم (المرحلة 6؛ البنية جاهزة في NEXUS AI).",
      "رفع ملفات المحاضرات PDF/Word وتحليلها — يحتاج تخزين ملفات ومعالجة على الخادم (المرحلة 5).",
      "تتبّع التقدّم بين الأجهزة — يحتاج حسابات (المرحلة 5).",
    ],
    localNote: "البطاقات محفوظة في متصفحك فقط.",
  },
  en: {
    tabs: { build: "Build cards", study: "Study" },
    buildTitle: "Paste your study material",
    buildSub: "One card per line: term — definition. Separated by a dash, tab, = or colon.",
    placeholder: "Example:\nDerivative — the rate of change\nLimit — the value a function approaches",
    generate: "Create cards",
    skipped: "lines skipped (no separator)",
    saved: "cards ready",
    clearAll: "Delete all cards",
    studyEmpty: "Add cards first from the “Build cards” tab.",
    flip: "Flip card",
    next: "Next",
    prev: "Previous",
    known: "I know it",
    unknown: "Review later",
    progress: "Progress",
    knownCount: "known",
    resetProgress: "Reset progress",
    front: "Question",
    back: "Answer",
    missingTitle: "What is not built yet, and why",
    missing: [
      "AI question and summary generation — needs a Gemini key on the server (phase 6; the plumbing exists in NEXUS AI).",
      "Lecture file upload (PDF/Word) and analysis — needs file storage and server processing (phase 5).",
      "Cross-device progress — needs accounts (phase 5).",
    ],
    localNote: "Cards are stored in your browser only.",
  },
};

type Tab = "build" | "study";

export function AcademyWorkspace() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [tab, setTab] = useState<Tab>("build");
  const [source, setSource] = useState("");
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ACADEMY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Flashcard[];
        if (Array.isArray(parsed)) setCards(parsed);
      }
    } catch {
      /* ignore corrupt storage */
    }
    setLoaded(true);
  }, []);

  const persist = useCallback((next: Flashcard[]) => {
    setCards(next);
    try {
      window.localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: keep working in memory */
    }
  }, []);

  const parsed = useMemo(() => parseCards(source), [source]);
  const current = cards[index] ?? null;
  const known = cards.filter((card) => card.known).length;

  const generate = () => {
    if (parsed.cards.length === 0) return;
    persist(parsed.cards);
    setIndex(0);
    setFlipped(false);
    setTab("study");
  };

  const mark = (value: boolean) => {
    if (!current) return;
    persist(cards.map((card) => (card.id === current.id ? { ...card, known: value } : card)));
    setFlipped(false);
    setIndex((currentIndex) => (currentIndex + 1 < cards.length ? currentIndex + 1 : 0));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
          {(["build", "study"] as Tab[]).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[12px] font-medium transition",
                tab === value ? "bg-gradient-to-r from-accent/25 to-accent-2/20 text-main" : "text-muted hover:text-main",
              )}
            >
              {L.tabs[value]}
            </button>
          ))}
        </div>
        <p className="ms-auto flex items-center gap-1.5 text-[10.5px] text-soft">
          <Info className="size-3.5 shrink-0" />
          {L.localNote}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl sm:p-4">
        {tab === "build" ? (
          <div>
            <p className="text-[13px] font-semibold text-main">{L.buildTitle}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-soft">{L.buildSub}</p>
            <textarea
              value={source}
              onChange={(event) => setSource(event.target.value)}
              placeholder={L.placeholder}
              dir="auto"
              className="nx-input nx-textarea mt-2 min-h-[170px] font-mono text-[12px]"
              aria-label={L.buildTitle}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={generate}
                disabled={parsed.cards.length === 0}
                className="nx-btn-glow inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:opacity-95 disabled:opacity-40"
              >
                <Plus className="size-3.5" />
                {L.generate}
              </button>
              <span className="tabular text-[11px] text-muted">
                {formatNumber(parsed.cards.length)} {L.saved}
              </span>
              {parsed.skipped > 0 ? (
                <span className="tabular text-[11px] text-warn">
                  {formatNumber(parsed.skipped)} {L.skipped}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setSource(lang === "ar"
                  ? "التفاضل — معدل تغيّر التابع عند نقطة\nالنهايات — القيمة التي يقترب منها التابع\nالمتجه — كمية لها مقدار واتجاه\nالتسارع — معدل تغيّر السرعة بالنسبة للزمن"
                  : "Derivative — the rate of change at a point\nLimit — the value a function approaches\nVector — a quantity with size and direction\nAcceleration — the rate of change of velocity")}
                className="ms-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
              >
                <Sparkles className="size-3" />
                {lang === "ar" ? "مثال" : "Example"}
              </button>
            </div>
          </div>
        ) : (
          <div>
            {!loaded ? null : cards.length === 0 ? (
              <p className="py-10 text-center text-[12px] text-soft">{L.studyEmpty}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular text-[11px] text-muted">
                    {L.progress}: {formatNumber(index + 1)} / {formatNumber(cards.length)}
                  </span>
                  <span className="tabular text-[11px] text-ok">
                    {formatNumber(known)} {L.knownCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      persist(cards.map((card) => ({ ...card, known: false })));
                      setIndex(0);
                      setFlipped(false);
                    }}
                    className="ms-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
                  >
                    <RotateCcw className="size-3" />
                    {L.resetProgress}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      persist([]);
                      setSource("");
                      setIndex(0);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-danger"
                  >
                    <Trash2 className="size-3" />
                    {L.clearAll}
                  </button>
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-main/[0.08]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-accent-3 to-accent-2 transition-[width]"
                    style={{ width: `${Math.round(((index + 1) / cards.length) * 100)}%` }}
                  />
                </div>

                {current ? (
                  <button
                    type="button"
                    onClick={() => setFlipped((value) => !value)}
                    className={cn(
                      "mt-3 flex min-h-[190px] w-full flex-col justify-center rounded-2xl border p-5 text-center transition",
                      flipped ? "border-accent/35 bg-accent/[0.09]" : "border-line bg-main/[0.02] hover:border-line-strong",
                    )}
                    aria-label={L.flip}
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-soft">
                      {flipped ? L.back : L.front}
                    </span>
                    <span className="mt-2 whitespace-pre-wrap break-words text-[15px] font-medium leading-relaxed text-main" dir="auto">
                      {flipped ? current.back : current.front}
                    </span>
                    <span className="mt-3 text-[10px] text-soft">{L.flip}</span>
                  </button>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setIndex((value) => (value > 0 ? value - 1 : cards.length - 1));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[11.5px] text-muted transition hover:text-main"
                  >
                    <ArrowRight className="size-3.5 ltr:hidden" />
                    <ArrowLeft className="size-3.5 rtl:hidden" />
                    {L.prev}
                  </button>
                  <button
                    type="button"
                    onClick={() => mark(false)}
                    className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[11.5px] font-medium text-warn transition hover:opacity-90"
                  >
                    {L.unknown}
                  </button>
                  <button
                    type="button"
                    onClick={() => mark(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-[11.5px] font-medium text-ok transition hover:opacity-90"
                  >
                    <Check className="size-3.5" />
                    {L.known}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setIndex((value) => (value + 1 < cards.length ? value + 1 : 0));
                    }}
                    className="ms-auto inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[11.5px] text-muted transition hover:text-main"
                  >
                    {L.next}
                    <ArrowLeft className="size-3.5 ltr:hidden" />
                    <ArrowRight className="size-3.5 rtl:hidden" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.missingTitle}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {L.missing.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-soft">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-soft" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
