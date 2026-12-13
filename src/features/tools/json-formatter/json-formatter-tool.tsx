"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { ErrorNote, StatTile, Toggle } from "@/components/ui/controls";
import { formatJson } from "@/lib/tools/json";

const text = {
  ar: {
    placeholder: '{ "name": "NEXUS X", "tools": 10 }',
    input: "الإدخال",
    result: "النتيجة",
    indent: "المسافة البادئة",
    sortKeys: "ترتيب المفاتيح أبجدياً",
    minify: "تصغير (سطر واحد)",
    valid: "JSON صالح",
    keys: "المفاتيح",
    depth: "العمق",
    size: "الحجم",
    errorAt: "الخطأ عند السطر {line}، العمود {column}",
    invalid: "JSON غير صالح",
  },
  en: {
    placeholder: '{ "name": "NEXUS X", "tools": 10 }',
    input: "Input",
    result: "Result",
    indent: "Indent",
    sortKeys: "Sort keys alphabetically",
    minify: "Minify (one line)",
    valid: "Valid JSON",
    keys: "Keys",
    depth: "Depth",
    size: "Size",
    errorAt: "Error at line {line}, column {column}",
    invalid: "Invalid JSON",
  },
};

export function JsonFormatterTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [value, setValue] = useState("");
  const [indent, setIndent] = useState<"2" | "4" | "tab">("2");
  const [sortKeys, setSortKeys] = useState(false);
  const [minify, setMinify] = useState(false);

  const result = useMemo(
    () =>
      formatJson(value, {
        indent: indent === "tab" ? "\t" : Number(indent),
        sortKeys,
        minify,
      }),
    [value, indent, sortKeys, minify],
  );

  const output = result.ok ? result.output : "";

  return (
    <ToolShell slug="json-formatter">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11.5px] font-medium text-muted">{L.input}</p>
            {result.ok ? (
              <span className="rounded-full border border-ok/30 bg-ok/10 px-2 py-0.5 text-[10.5px] font-medium text-ok">
                {L.valid}
              </span>
            ) : null}
          </div>
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={L.placeholder}
            spellCheck={false}
            dir="ltr"
            className="nx-input nx-textarea min-h-[300px] font-mono text-[12px]"
            aria-label={L.input}
          />
        </div>

        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-muted">{L.result}</p>
            <CopyButton value={output} disabled={!result.ok} />
          </div>
          {!result.ok && value.trim() ? (
            <ErrorNote>
              <span className="block font-semibold">{L.invalid}</span>
              <span className="mt-0.5 block font-mono text-[10.5px]" dir="ltr">
                {result.issue.message}
              </span>
              <span className="mt-1 block">
                {L.errorAt
                  .replace("{line}", String(result.issue.line))
                  .replace("{column}", String(result.issue.column))}
              </span>
            </ErrorNote>
          ) : null}
          <pre
            className="mt-2 max-h-[300px] min-h-[220px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-main/[0.02] p-3 font-mono text-[12px] leading-relaxed text-main"
            dir="ltr"
          >
            {output || <span className="text-soft">—</span>}
          </pre>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[11.5px] text-muted">
          {L.indent}
          <select
            value={indent}
            onChange={(event) => setIndent(event.target.value as "2" | "4" | "tab")}
            className="nx-input nx-select w-auto py-1.5 text-[11.5px]"
          >
            <option value="2">2</option>
            <option value="4">4</option>
            <option value="tab">Tab</option>
          </select>
        </label>
        <Toggle checked={sortKeys} onChange={setSortKeys} label={L.sortKeys} />
        <Toggle checked={minify} onChange={setMinify} label={L.minify} />
        {result.ok ? (
          <div className="ms-auto flex gap-2">
            <StatTile label={L.keys} value={formatNumber(result.keys)} />
            <StatTile label={L.depth} value={formatNumber(result.depth)} />
            <StatTile label={L.size} value={`${formatNumber(new Blob([output]).size)} B`} />
          </div>
        ) : null}
      </div>
    </ToolShell>
  );
}
