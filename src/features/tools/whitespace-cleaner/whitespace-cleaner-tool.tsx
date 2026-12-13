"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { Toggle, StatTile } from "@/components/ui/controls";
import { cleanWhitespace, defaultCleanOptions, type CleanOptions } from "@/lib/tools/text";

const text = {
  ar: {
    placeholder: "الصق النص غير المرتّب هنا…",
    result: "النتيجة",
    options: "الخيارات",
    collapseSpaces: "دمج المسافات المتكررة في مسافة واحدة",
    trimLines: "إزالة المسافات من بداية ونهاية كل سطر",
    removeEmptyLines: "حذف الأسطر الفارغة",
    joinLines: "دمج كل الأسطر في فقرة واحدة",
    removeInvisible: "إزالة المحارف الخفية (المسافة الصفرية وغيرها)",
    removed: "محارف أُزيلت",
    before: "قبل",
    after: "بعد",
  },
  en: {
    placeholder: "Paste messy text here…",
    result: "Result",
    options: "Options",
    collapseSpaces: "Collapse repeated spaces into one",
    trimLines: "Trim the start and end of each line",
    removeEmptyLines: "Remove empty lines",
    joinLines: "Join all lines into one paragraph",
    removeInvisible: "Remove invisible characters (zero-width and friends)",
    removed: "Characters removed",
    before: "Before",
    after: "After",
  },
};

export function WhitespaceCleanerTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [value, setValue] = useState("");
  const [options, setOptions] = useState<CleanOptions>(defaultCleanOptions);

  const output = useMemo(() => (value ? cleanWhitespace(value, options) : ""), [value, options]);
  const removed = Math.max(0, value.length - output.length);

  const setOption = (key: keyof CleanOptions, next: boolean) =>
    setOptions((current) => ({ ...current, [key]: next }));

  return (
    <ToolShell slug="whitespace-cleaner">
      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <p className="mb-2 text-[11.5px] font-medium text-muted">{L.before}</p>
            <textarea
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={L.placeholder}
              dir="auto"
              className="nx-input nx-textarea min-h-[260px]"
              aria-label={L.before}
            />
          </div>

          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11.5px] font-medium text-muted">{L.result}</p>
              <CopyButton value={output} />
            </div>
            <div
              className="min-h-[260px] whitespace-pre-wrap break-words rounded-xl border border-line bg-main/[0.02] p-3 font-mono text-[12px] leading-relaxed text-main"
              dir="auto"
            >
              {output || <span className="text-soft">—</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">
              {L.options}
            </p>
            <div className="flex flex-col gap-2.5">
              <Toggle
                checked={options.collapseSpaces}
                onChange={(next) => setOption("collapseSpaces", next)}
                label={L.collapseSpaces}
              />
              <Toggle
                checked={options.trimLines}
                onChange={(next) => setOption("trimLines", next)}
                label={L.trimLines}
              />
              <Toggle
                checked={options.removeEmptyLines}
                onChange={(next) => setOption("removeEmptyLines", next)}
                label={L.removeEmptyLines}
              />
              <Toggle
                checked={options.joinLines}
                onChange={(next) => setOption("joinLines", next)}
                label={L.joinLines}
              />
              <Toggle
                checked={options.removeInvisible}
                onChange={(next) => setOption("removeInvisible", next)}
                label={L.removeInvisible}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <StatTile label={L.before} value={formatNumber(value.length)} />
            <StatTile label={L.after} value={formatNumber(output.length)} />
            <StatTile label={L.removed} value={formatNumber(removed)} accent />
          </div>
        </div>
      </div>
    </ToolShell>
  );
}
