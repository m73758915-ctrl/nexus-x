"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { StatTile } from "@/components/ui/controls";
import { analyzeText } from "@/lib/tools/text";

const text = {
  ar: {
    placeholder: "اكتب أو الصق النص هنا…",
    words: "الكلمات",
    characters: "الحروف",
    noSpaces: "بدون مسافات",
    lines: "الأسطر",
    sentences: "الجمل",
    paragraphs: "الفقرات",
    reading: "زمن القراءة",
    speaking: "زمن الإلقاء",
    speed: "على أساس 200 كلمة/دقيقة قراءة، و130 كلمة/دقيقة إلقاء",
    clear: "مسح",
  },
  en: {
    placeholder: "Type or paste your text here…",
    words: "Words",
    characters: "Characters",
    noSpaces: "Without spaces",
    lines: "Lines",
    sentences: "Sentences",
    paragraphs: "Paragraphs",
    reading: "Reading time",
    speaking: "Speaking time",
    speed: "Based on 200 wpm reading and 130 wpm speaking",
    clear: "Clear",
  },
};

function duration(
  seconds: number,
  lang: "ar" | "en",
  formatNumber: (value: number) => string,
): string {
  // The same formatter as every other number on the site, so a zero here is a
  // Latin digits everywhere: the site formats every number with the shared formatter.
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes === 0) return lang === "ar" ? `${formatNumber(rest)} ث` : `${formatNumber(rest)}s`;
  return lang === "ar"
    ? `${formatNumber(minutes)} د ${formatNumber(rest)} ث`
    : `${formatNumber(minutes)}m ${formatNumber(rest)}s`;
}

export function WordCounterTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [value, setValue] = useState("");
  const stats = useMemo(() => analyzeText(value), [value]);

  return (
    <ToolShell slug="word-counter">
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-muted">{L.words}</span>
            <button
              type="button"
              onClick={() => setValue("")}
              className="rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
            >
              {L.clear}
            </button>
          </div>
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={L.placeholder}
            className="nx-input nx-textarea min-h-[320px] font-normal"
            dir="auto"
            aria-label={L.placeholder}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <StatTile label={L.words} value={formatNumber(stats.words)} accent />
            <StatTile label={L.characters} value={formatNumber(stats.characters)} accent />
            <StatTile label={L.noSpaces} value={formatNumber(stats.charactersNoSpaces)} />
            <StatTile label={L.lines} value={formatNumber(stats.lines)} />
            <StatTile label={L.sentences} value={formatNumber(stats.sentences)} />
            <StatTile label={L.paragraphs} value={formatNumber(stats.paragraphs)} />
          </div>

          <div className="rounded-xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-muted">{L.reading}</span>
              <span className="tabular font-semibold text-main">{duration(stats.readingSeconds, lang, formatNumber)}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[12px]">
              <span className="text-muted">{L.speaking}</span>
              <span className="tabular font-semibold text-main">{duration(stats.speakingSeconds, lang, formatNumber)}</span>
            </div>
            <p className="mt-2 border-t border-line pt-2 text-[10.5px] leading-relaxed text-soft">{L.speed}</p>
          </div>
        </div>
      </div>
    </ToolShell>
  );
}
