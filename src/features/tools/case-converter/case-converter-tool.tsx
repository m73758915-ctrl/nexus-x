"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { convertCase, type CaseMode } from "@/lib/tools/text";

const text = {
  ar: {
    placeholder: "الصق النص هنا…",
    result: "النتيجة",
    copy: "نسخ",
    modes: {
      upper: "كبير",
      lower: "صغير",
      title: "عنوان",
      sentence: "جملة",
      camel: "camelCase",
      pascal: "PascalCase",
      snake: "snake_case",
      kebab: "kebab-case",
      constant: "CONSTANT",
      alternating: "متذبذب",
      inverse: "عكسي",
    } as Record<CaseMode, string>,
  },
  en: {
    placeholder: "Paste your text here…",
    result: "Result",
    copy: "Copy",
    modes: {
      upper: "UPPER",
      lower: "lower",
      title: "Title Case",
      sentence: "Sentence",
      camel: "camelCase",
      pascal: "PascalCase",
      snake: "snake_case",
      kebab: "kebab-case",
      constant: "CONSTANT",
      alternating: "aLtErNaTiNg",
      inverse: "iNVERSE",
    } as Record<CaseMode, string>,
  },
};

const modes: CaseMode[] = [
  "upper",
  "lower",
  "title",
  "sentence",
  "camel",
  "pascal",
  "snake",
  "kebab",
  "constant",
  "alternating",
  "inverse",
];

export function CaseConverterTool() {
  const { lang } = useI18n();
  const L = text[lang];
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<CaseMode>("upper");

  const output = useMemo(() => (value ? convertCase(value, mode) : ""), [value, mode]);

  return (
    <ToolShell slug="case-converter">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <p className="mb-2 text-[11.5px] font-medium text-muted">{L.placeholder}</p>
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={L.placeholder}
            dir="auto"
            className="nx-input nx-textarea min-h-[240px]"
            aria-label={L.placeholder}
          />
        </div>

        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-muted">{L.result}</p>
            <CopyButton value={output} label={L.copy} />
          </div>
          <div
            className="min-h-[240px] whitespace-pre-wrap break-words rounded-xl border border-line bg-main/[0.02] p-3 text-[13px] leading-relaxed text-main"
            dir="auto"
          >
            {output || <span className="text-soft">—</span>}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {modes.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setMode(item)}
            aria-pressed={mode === item}
            className={
              mode === item
                ? "rounded-lg border border-accent/40 bg-accent/15 px-2.5 py-1.5 text-[11.5px] font-medium text-main"
                : "rounded-lg border border-line px-2.5 py-1.5 text-[11.5px] font-medium text-muted transition hover:border-line-strong hover:text-main"
            }
          >
            {L.modes[item]}
          </button>
        ))}
      </div>
    </ToolShell>
  );
}
