"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Info, Loader2, Plus, RotateCcw, Share2, Sparkles, Trash2, Upload } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ACADEMY_STORAGE_KEY, parseCards, type Flashcard } from "@/lib/academy/flashcards";
import { awardXp } from "@/lib/xp/store";
import { ShareDialog } from "@/components/share/share-dialog";
import { ExamPanel } from "@/components/academy/exam-panel";
import type { SharePayload } from "@/lib/share/link";
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import { arNumbered, counted, enNumbered } from "@/lib/i18n/plural";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    tabs: { build: "إنشاء البطاقات", study: "مراجعة", assist: "أسئلة وملخص", exam: "امتحان" },
    buildTitle: "الصق مادة المذاكرة",
    buildSub: "كل سطر بطاقة: المصطلح — التعريف. الفاصل شرطة أو Tab أو = أو نقطتان.",
    placeholder: "مثال:\nالتفاضل — دراسة معدل التغيّر\nالنهايات — القيمة التي يقترب منها التابع",
    generate: "أنشئ البطاقات",
    skipped: "لم تُقرأ (بلا فاصل)",
    saved: "جاهزة",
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
    shareDeck: "شارك المجموعة",
    front: "السؤال",
    back: "الجواب",
    localNote: "البطاقات محفوظة في متصفحك فقط.",
    uploadTitle: "ارفع صورة أو PDF",
    uploadHint: "اسحب الملف هنا أو اضغط للاختيار — يُقرأ النص ويُوضع في الصندوق لتراجعه قبل الإنشاء.",
    uploadPrivacy:
      "الملف الذي تختاره هنا يُرفع إلى خادم الموقع ويُرسل إلى Gemini من Google لقراءة نصه. لا نخزّن الملف ولا النص المستخرج عندنا، وGoogle قد تحتفظ بالطلب مدة تحددها سياستها الخاصة.",
    limits:
      "الحد الأقصى للملف 6 ميغابايت، وللصور JPG أو PNG أو WEBP أو PDF. يُقرأ ملف PDF كاملاً صفحة بعد صفحة، ويُوقف القراءة عند 40000 حرف. وقراءة النص العربي من صورة قد تكون غير دقيقة، فراجع النص في الصندوق قبل أن تنشئ البطاقات.",
    extracting: "جارٍ استخراج النص… قد يأخذ نصف دقيقة.",
    pagesRead: "قُرئت الصفحات",
    partialRead: "تعذّرت قراءة بقية الصفحات الآن. أعد المحاولة، أو أنشئ من المقروء.",
    onePage: "قُرئت صفحة واحدة",
    appended: "أُضيف النص إلى ما في الصندوق.",
    assistTitle: "أسئلة وملخص من نفس المادة",
    assistSub: "يقرأ النص الذي في الصندوق ويكتب ملخصاً قصيراً وأسئلة مراجعة من المادة نفسها.",
    assistPrivacy:
      "نص المادة في الصندوق يذهب عبر خادم الموقع إلى OpenRouter أولاً عند توفره، ثم Groq عند تفعيله، ثم Cloudflare Workers AI عند تفعيله، ثم Gemini. الموقع لا يحفظ النص أو النتيجة، والمزوّد الذي يرد قد يحتفظ بالطلب مدة تحددها سياسته الخاصة.",
    assistRun: "أنشئ الأسئلة والملخص",
    assistRunning: "جارٍ التوليد… قد يأخذ نصف دقيقة.",
    assistEmpty: "الصق مادة في تبويب «إنشاء البطاقات» أولاً، أو ارفع صورة أو PDF هناك. هذا التبويب يقرأ نفس النص.",
    assistSummary: "الملخص",
    assistQuestions: "أسئلة المراجعة",
    assistAddCards: "أضف الأسئلة كبطاقات",
    assistShow: "أظهر الجواب",
    assistHide: "أخفِ الجواب",
    assistFailed: "تعذّر توليد الأسئلة الآن. المادة باقية كما هي، وإنشاء البطاقات من النص يعمل بدون اتصال.",
    assistOffline: "لا اتصال الآن. توليد الأسئلة يحتاج اتصالاً، وإنشاء البطاقات من النص يعمل بدون اتصال.",
    noticeCreated: (cards: string) => `أُنشئت ${cards} وحُفظت في متصفحك.`,
    noticeReset: "أُعيد تقدّم المجموعة إلى البداية.",
    noticeCleared: "حُذفت كل البطاقات والمادة من هذا المتصفح.",
    noticeQuestions: (questions: string) => `أُضيفت ${questions} كأسئلة مراجعة.`,
    errors: {
      too_large: "الملف أكبر من 6 ميغابايت. اختصر الملف أو ارفع صفحة واحدة.",
      unsupported_type: "النوع غير مدعوم. المقبول: صورة (JPG أو PNG أو WEBP) أو PDF.",
      no_text: "لم أجد نصاً مقروءاً في هذا الملف. جرّب صورة أوضح.",
      rate_limited: "طلبات كثيرة بسرعة. انتظر دقيقة ثم أعد المحاولة.",
      daily_limit: "وصلت إلى الحد اليومي للطلبات. جرّب لاحقاً أو استخدم الأدوات المحلية.",
      all_ai_unavailable: "الذكاء الاصطناعي غير متاح الآن. جرّب لاحقاً؛ الأدوات التي تعمل محلياً لا تتأثر.",
      provider_quota: "وصل Gemini إلى حد الاستخدام. جرّب لاحقاً؛ الأدوات التي تعمل محلياً لا تتأثر.",
      not_configured: "استخراج النص من الملفات غير متاح الآن. الصق النص في الصندوق بدلاً من ذلك.",
      blocked: "رُفض الملف من فلتر المحتوى.",
      upstream: "تعذّر الوصول إلى Gemini الآن. أعد المحاولة بعد قليل، أو الصق نص المادة في الصندوق بدلاً من الملف.",
      empty_reply: "وصل رد فارغ من Gemini. أعد المحاولة.",
      network: "انقطع الاتصال. تحقّق من الشبكة وأعد المحاولة.",
      forbidden: "هذا الطلب لم يأتِ من الموقع نفسه، فتم رفضه.",
      bad_request: "تعذّر قراءة الملف. أعد اختياره.",
    } as Record<string, string>,
  },
  en: {
    tabs: { build: "Build cards", study: "Study", assist: "Questions & summary", exam: "Exam" },
    buildTitle: "Paste your study material",
    buildSub: "One card per line: term — definition. Separated by a dash, tab, = or colon.",
    placeholder: "Example:\nDerivative — the rate of change\nLimit — the value a function approaches",
    generate: "Create cards",
    skipped: "skipped (no separator)",
    saved: "ready",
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
    shareDeck: "Share deck",
    front: "Question",
    back: "Answer",
    localNote: "Cards are stored in your browser only.",
    uploadTitle: "Upload an image or PDF",
    uploadHint: "Drop a file here or click to choose — the text is read and placed in the box for you to review first.",
    uploadPrivacy:
      "A file you choose here is uploaded to this site's server and sent to Google's Gemini to read its text. We keep neither the file nor the extracted text, and Google may keep the request for as long as its own policy allows.",
    limits:
      "Up to 6 MB per file, as a JPG, PNG, WEBP image or a PDF. A PDF is read page by page to the end, stopping at 40,000 characters. Reading Arabic from an image can be unreliable, so check the text in the box before you create the cards.",
    extracting: "Extracting the text… this can take half a minute.",
    pagesRead: "Pages read",
    partialRead: "the rest of the pages could not be read. Try again, or work from what was read.",
    onePage: "One page read",
    appended: "The text was added to what was already in the box.",
    assistTitle: "Questions and a summary from the same material",
    assistSub: "Reads the text in the box and writes a short summary and review questions from that material.",
    assistPrivacy:
      "The text in the box goes through this site to OpenRouter first when enabled, then Groq if enabled, then Cloudflare Workers AI if enabled, then Gemini. This site saves neither the text nor the result, and the provider that answers may keep the request for as long as its own policy allows.",
    assistRun: "Generate questions and summary",
    assistRunning: "Generating… this can take half a minute.",
    assistEmpty: "Paste material in the “Build cards” tab first, or upload an image or PDF there. This tab reads the same text.",
    assistSummary: "Summary",
    assistQuestions: "Review questions",
    assistAddCards: "Add the questions as cards",
    assistShow: "Show answer",
    assistHide: "Hide answer",
    assistFailed: "The questions could not be generated right now. Your material is untouched, and building cards from the text works offline.",
    assistOffline: "No connection right now. Generating questions needs one; building cards from the text works offline.",
    noticeCreated: (cards: string) => `Created ${cards}, saved in your browser.`,
    noticeReset: "Deck progress reset to the first card.",
    noticeCleared: "All cards and the material were deleted from this browser.",
    noticeQuestions: (questions: string) => `Added ${questions} as review cards.`,
    errors: {
      too_large: "That file is over 6 MB. Trim it or upload a single page.",
      unsupported_type: "Unsupported type. Use an image (JPG, PNG, WEBP) or a PDF.",
      no_text: "No readable text was found in that file. Try a clearer image.",
      rate_limited: "Too many requests in a row. Wait a minute and try again.",
      daily_limit: "You reached the daily request limit. Try later or use the local tools.",
      all_ai_unavailable: "AI is unavailable right now. Try again later; local tools are unaffected.",
      provider_quota: "Gemini reached its usage limit. Try again later; local tools are unaffected.",
      not_configured: "Reading text from files is unavailable right now. Paste the text into the box instead.",
      blocked: "The file was refused by the content filter.",
      upstream: "Could not reach Gemini right now. Try again shortly, or paste the material into the box instead of the file.",
      empty_reply: "Gemini sent an empty reply. Try again.",
      network: "The connection dropped. Check your network and try again.",
      forbidden: "That request did not come from this site, so it was rejected.",
      bad_request: "That file could not be read. Choose it again.",
    } as Record<string, string>,
  },
};

type Tab = "build" | "study" | "assist" | "exam";

/** Pages asked from the extract route at a time, and the most material kept. */
const PAGES_PER_READ = 6;
const MAX_MATERIAL_CHARS = 40000;

export function AcademyWorkspace() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [tab, setTab] = useState<Tab>("build");
  const [source, setSource] = useState("");
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [extractNote, setExtractNote] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [assist, setAssist] = useState<{ summary: string; questions: { q: string; a: string }[] } | null>(null);
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);

  const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
  const MAX_BYTES = 6 * 1024 * 1024;

  const extractFromFile = useCallback(
    async (file: File, options?: { replace?: boolean }) => {
      setExtractError(null);
      setExtractNote(null);

      if (!ACCEPTED.includes(file.type)) {
        setExtractError(L.errors.unsupported_type);
        return;
      }
      if (file.size > MAX_BYTES) {
        setExtractError(L.errors.too_large);
        return;
      }

      setExtracting(true);
      try {
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(new Error("read"));
          reader.readAsDataURL(file);
        });

        // A long chapter is read in page ranges, so nothing is silently cut off.
        const parts: string[] = [];
        const ranges: string[] = [];
        let total: number | null = null;
        let partial = false;
        let start = 1;
        for (let round = 0; round < 12; round += 1) {
          const ask = () =>
            fetch("/api/ai/extract", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fileName: file.name,
                mimeType: file.type,
                data,
                pages: { start, end: start + PAGES_PER_READ - 1 },
              }),
            });

          // One chunk failing must not silently shorten the chapter: try once
          // more, and if it still fails, say plainly which pages were missed.
          let response = await ask();
          for (const pause of [2000, 4500]) {
            if (response.ok) break;
            await new Promise((resolve) => setTimeout(resolve, pause));
            response = await ask();
          }

          const payload = (await response.json().catch(() => ({}))) as {
            text?: string;
            pagesRead?: string | null;
            totalPages?: number | null;
            error?: string;
            message?: string;
          };

          if (!response.ok || !payload.text) {
            if (parts.length === 0) {
              setExtractError(L.errors[payload.error ?? "upstream"] ?? L.errors.upstream);
              return;
            }
            partial = true;
            break;
          }

          parts.push(payload.text.trim());
          if (payload.pagesRead) ranges.push(payload.pagesRead);
          if (typeof payload.totalPages === "number" && payload.totalPages > 0) total = payload.totalPages;

          // The page count is a hint, not the rule: keep asking for the next
          // chunk until the file stops answering with new text.
          if (total && start + PAGES_PER_READ > total) break;
          if (parts.join("\n\n").length > MAX_MATERIAL_CHARS) break;
          const lastRange = (payload.pagesRead ?? "").split("-").map((value) => Number(value.trim()));
          const reachedEnd = lastRange.length === 2 && lastRange[1] >= start && lastRange[1] < start + PAGES_PER_READ - 1;
          if (reachedEnd) break;
          start += PAGES_PER_READ;
        }

        const clean = parts.join("\n\n").trim().slice(0, MAX_MATERIAL_CHARS);
        if (!clean) {
          setExtractError(L.errors.no_text);
          return;
        }
        setSource((current) =>
          options?.replace || !current.trim() ? clean : `${current.trimEnd()}\n\n${clean}`,
        );
        setExtractNote(
          partial
            ? `${L.pagesRead}: ${ranges.join("، ")}${total ? ` / ${total}` : ""} — ${L.partialRead}`
            : total && total > PAGES_PER_READ
            ? `${L.pagesRead}: ${ranges.join("، ")} / ${total}`
            : ranges.length > 1
              ? `${L.pagesRead}: ${ranges.join("، ")}`
              : L.onePage,
        );
      } catch {
        setExtractError(L.errors.network);
      } finally {
        setExtracting(false);
      }
    },
    [L],
  );

  useEffect(() => {
    let stored: Flashcard[] | null = null;
    try {
      const raw = window.localStorage.getItem(ACADEMY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Flashcard[];
        if (Array.isArray(parsed)) stored = parsed;
      }
    } catch {
      /* ignore corrupt storage */
    }
    if (stored) setCards(stored);

    // A search result links here as /academy?find=<card id>: open that card.
    const find = new URLSearchParams(window.location.search).get("find");
    if (find && stored) {
      const at = stored.findIndex((card) => card.id === find);
      if (at >= 0) {
        setIndex(at);
        setTab("study");
      }
    }
    setLoaded(true);
  }, []);

  const persist = useCallback((next: Flashcard[]) => {
    setCards(next);
    try {
      window.localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: keep working in memory, but say so */
      noticeStorageFailed();
    }
  }, []);

  const parsed = useMemo(() => parseCards(source), [source]);
  const current = cards[index] ?? null;
  const known = cards.filter((card) => card.known).length;

  const cardsPhrase = (count: number) =>
    lang === "ar"
      ? arNumbered(count, counted.cards)
      : enNumbered(count, "card", "cards");

  const linesPhrase = (count: number) =>
    lang === "ar"
      ? arNumbered(count, counted.lines)
      : enNumbered(count, "line", "lines");

  const questionsPhrase = (count: number) =>
    lang === "ar"
      ? arNumbered(count, counted.questions)
      : enNumbered(count, "question", "questions");

  /** Asks for a summary and review questions built only from the text in the box. */
  const runAssist = async () => {
    const material = source.trim();
    if (material.length < 40) {
      setAssistError(L.assistEmpty);
      return;
    }
    setAssistBusy(true);
    setAssistError(null);
    try {
      const response = await fetch("/api/ai/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: material, lang }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        summary?: string;
        questions?: { q?: string; a?: string }[];
        error?: string;
      };
      const questions = Array.isArray(payload.questions)
        ? payload.questions
            .map((row) => ({ q: String(row?.q ?? "").trim(), a: String(row?.a ?? "").trim() }))
            .filter((row) => row.q.length > 0)
        : [];
      if (!response.ok || (!payload.summary && questions.length === 0)) {
        // Only the two codes with a wording of their own are reused here: the
        // extraction messages talk about uploading a file, which is the other tab.
        const code = payload.error ?? "";
        setAssistError(
          ["rate_limited", "daily_limit", "provider_quota", "all_ai_unavailable", "forbidden", "blocked"].includes(code) ? L.errors[code] : L.assistFailed,
        );
        return;
      }
      setAssist({ summary: String(payload.summary ?? "").trim(), questions });
      setRevealed([]);
    } catch {
      setAssistError(L.assistOffline);
    } finally {
      setAssistBusy(false);
    }
  };

  /** The generated questions join the deck; the card flow itself is untouched. */
  const addQuestionsAsCards = () => {
    if (!assist || assist.questions.length === 0) return;
    const stamp = Date.now().toString(36);
    const added = assist.questions.map((row, position) => ({
      id: `q${stamp}-${position}`,
      front: row.q.slice(0, 900),
      back: row.a.slice(0, 2000),
      known: false,
    }));
    persist([...cards, ...added]);
    setIndex(cards.length);
    setFlipped(false);
    setTab("study");
    notice(L.noticeQuestions(questionsPhrase(added.length)));
  };

  const generate = () => {
    if (parsed.cards.length === 0) return;
    persist(parsed.cards);
    setIndex(0);
    setFlipped(false);
    setTab("study");
    notice(L.noticeCreated(cardsPhrase(parsed.cards.length)));
  };

  const mark = (value: boolean) => {
    if (!current) return;
    if (value && !current.known) awardXp("card");
    persist(cards.map((card) => (card.id === current.id ? { ...card, known: value } : card)));
    setFlipped(false);
    setIndex((currentIndex) => (currentIndex + 1 < cards.length ? currentIndex + 1 : 0));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
          {(["build", "study", "assist", "exam"] as Tab[]).map((value) => (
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
        <p className="ms-auto flex items-center gap-1.5 text-[12px] text-soft">
          <Info className="size-3.5 shrink-0" />
          {L.localNote}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl sm:p-4">
        {tab === "build" ? (
          <div>
            <p className="text-[13px] font-semibold text-main">{L.buildTitle}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-soft">{L.buildSub}</p>

            <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-accent/35 bg-accent/[0.07] px-2.5 py-1.5 text-[12px] leading-relaxed text-muted">
              <Info className="mt-0.5 size-3 shrink-0 text-accent" />
              {L.uploadPrivacy}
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
                if (file) void extractFromFile(file);
              }}
              className={cn(
                "mt-2 cursor-pointer border-b border-dashed border-line-strong p-3 text-center transition",
                dragging ? "border-accent/60 bg-accent/[0.06]" : "border-line-strong bg-main/[0.02] hover:border-accent/50",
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
                  if (file) void extractFromFile(file);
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
              <p className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[12px] leading-relaxed text-danger">
                {extractError}
              </p>
            ) : null}
            {extractNote && !extractError ? (
              <p className="mt-2 text-[12px] text-soft">{extractNote}</p>
            ) : null}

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
                className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 py-2 text-[12px] font-semibold transition disabled:opacity-40"
              >
                <Plus className="size-3.5" />
                {L.generate}
              </button>
              <span className="tabular text-[12px] text-muted">
                {cardsPhrase(parsed.cards.length)} {L.saved}
              </span>
              {parsed.skipped > 0 ? (
                <span className="tabular text-[12px] text-warn">
                  {linesPhrase(parsed.skipped)} {L.skipped}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setSource(lang === "ar"
                  ? "التفاضل — معدل تغيّر التابع عند نقطة\nالنهايات — القيمة التي يقترب منها التابع\nالمتجه — كمية لها مقدار واتجاه\nالتسارع — معدل تغيّر السرعة بالنسبة للزمن"
                  : "Derivative — the rate of change at a point\nLimit — the value a function approaches\nVector — a quantity with size and direction\nAcceleration — the rate of change of velocity")}
                className="ms-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-main"
              >
                <Sparkles className="size-3" />
                {lang === "ar" ? "مثال" : "Example"}
              </button>
            </div>
          </div>
        ) : tab === "study" ? (
          <div>
            {!loaded ? null : cards.length === 0 ? (
              <p className="py-10 text-center text-[12px] text-soft">{L.studyEmpty}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular text-[12px] text-muted">
                    {L.progress}: {formatNumber(index + 1)} / {formatNumber(cards.length)}
                  </span>
                  <span className="tabular text-[12px] text-ok">
                    {formatNumber(known)} {L.knownCount}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSharePayload({
                        v: 1,
                        kind: "deck",
                        title: lang === "ar" ? "بطاقات المراجعة" : "Revision cards",
                        cards: cards.map((card) => ({ f: card.front, b: card.back })),
                      })
                    }
                    className="ms-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-main"
                  >
                    <Share2 className="size-3" />
                    {L.shareDeck}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      persist(cards.map((card) => ({ ...card, known: false })));
                      setIndex(0);
                      setFlipped(false);
                      notice(L.noticeReset);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-main"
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
                      notice(L.noticeCleared);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-danger"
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
                      "mx-auto mt-3 flex min-h-[240px] w-full max-w-[720px] flex-col justify-start rounded-2xl border px-5 py-5 text-start transition sm:px-7 sm:py-7",
                      flipped ? "border-accent/35 bg-accent/[0.09]" : "border-line bg-main/[0.02] hover:border-line-strong",
                    )}
                    aria-label={L.flip}
                  >
                    <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">
                      {flipped ? L.back : L.front}
                    </span>
                    <span
                      className={cn(
                        "mt-2.5 whitespace-pre-wrap break-words text-main",
                        flipped
                          ? "text-[14px] font-normal leading-[1.85]"
                          : "text-[19px] font-semibold leading-[1.55] sm:text-[21px]",
                      )}
                      dir="auto"
                    >
                      {flipped ? current.back : current.front}
                    </span>
                    <span className="mt-auto pt-4 text-[12px] text-soft">{L.flip}</span>
                  </button>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setIndex((value) => (value > 0 ? value - 1 : cards.length - 1));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-muted transition hover:text-main"
                  >
                    <ArrowRight className="size-3.5 ltr:hidden" />
                    <ArrowLeft className="size-3.5 rtl:hidden" />
                    {L.prev}
                  </button>
                  <button
                    type="button"
                    onClick={() => mark(false)}
                    className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[12px] font-medium text-warn transition hover:opacity-90"
                  >
                    {L.unknown}
                  </button>
                  <button
                    type="button"
                    onClick={() => mark(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-[12px] font-medium text-ok transition hover:opacity-90"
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
                    className="ms-auto inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-muted transition hover:text-main"
                  >
                    {L.next}
                    <ArrowLeft className="size-3.5 ltr:hidden" />
                    <ArrowRight className="size-3.5 rtl:hidden" />
                  </button>
                </div>
              </>
            )}
          </div>
        ) : tab === "exam" ? (
          <ExamPanel
            source={source}
            onSource={setSource}
            extracting={extracting}
            extractError={extractError}
            extractNote={extractNote}
            onFile={(file) => void extractFromFile(file, { replace: true })}
          />
        ) : (
          <div>
            <p className="text-[13px] font-semibold text-main">{L.assistTitle}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-soft">{L.assistSub}</p>

            <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-accent/35 bg-accent/[0.07] px-2.5 py-1.5 text-[12px] leading-relaxed text-muted">
              <Info className="mt-0.5 size-3 shrink-0 text-accent" />
              {L.assistPrivacy}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void runAssist()}
                disabled={assistBusy || source.trim().length < 40}
                className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 py-2 text-[12px] font-semibold transition disabled:opacity-40"
              >
                {assistBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                {assistBusy ? L.assistRunning : L.assistRun}
              </button>
              {assist && assist.questions.length > 0 ? (
                <button
                  type="button"
                  onClick={addQuestionsAsCards}
                  className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-[12px] text-muted transition hover:border-line-strong hover:text-main"
                >
                  <Plus className="size-3.5" />
                  {L.assistAddCards}
                </button>
              ) : null}
            </div>

            {assistError ? (
              <p className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[12px] leading-relaxed text-danger">
                {assistError}
              </p>
            ) : null}

            {assist ? (
              <div className="mt-3 flex flex-col gap-2">
                {assist.summary ? (
                  <div className="rounded-xl border border-line bg-main/[0.02] px-3 py-2.5">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.assistSummary}</p>
                    <p className="mt-1.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-main" dir="auto">
                      {assist.summary}
                    </p>
                  </div>
                ) : null}
                {assist.questions.length > 0 ? (
                  <>
                    <p className="tabular text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">
                      {L.assistQuestions} · {formatNumber(assist.questions.length)}
                    </p>
                    <ol className="flex flex-col gap-1.5">
                      {assist.questions.map((item, position) => {
                        const open = revealed.includes(position);
                        return (
                          <li key={`${position}-${item.q.slice(0, 12)}`} className="rounded-xl border border-line bg-main/[0.02] px-3 py-2">
                            <p className="text-[12.5px] leading-relaxed text-main" dir="auto">
                              {item.q}
                            </p>
                            {open && item.a ? (
                              <p className="mt-1.5 border-t border-line pt-1.5 text-[12px] leading-relaxed text-muted" dir="auto">
                                {item.a}
                              </p>
                            ) : null}
                            {item.a ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealed((current) =>
                                    current.includes(position)
                                      ? current.filter((value) => value !== position)
                                      : [...current, position],
                                  )
                                }
                                className="mt-1.5 rounded-lg border border-line px-2 py-0.5 text-[12px] text-soft transition hover:border-line-strong hover:text-main"
                              >
                                {open ? L.assistHide : L.assistShow}
                              </button>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                  </>
                ) : null}
              </div>
            ) : source.trim().length < 40 ? (
              <p className="mt-3 border-t border-dashed border-line px-3 py-6 text-center text-[12px] text-soft">
                {L.assistEmpty}
              </p>
            ) : null}
          </div>
        )}
      </div>
      <ShareDialog payload={sharePayload} onClose={() => setSharePayload(null)} />
    </div>
  );
}
