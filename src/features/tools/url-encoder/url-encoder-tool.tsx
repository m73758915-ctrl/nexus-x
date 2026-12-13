"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { ErrorNote, Segmented } from "@/components/ui/controls";
import { decodeUrl, encodeUrl, type UrlMode } from "@/lib/tools/encoding";

const text = {
  ar: {
    encode: "ترميز",
    decode: "فك الترميز",
    component: "مقطع رابط (encodeURIComponent)",
    uri: "رابط كامل (encodeURI)",
    placeholderEncode: "https://example.com/بحث عن أدوات",
    placeholderDecode: "https://example.com/%D8%A8%D8%AD%D8%AB",
    output: "النتيجة",
    error: "هذا النص يحتوي على ترميز غير صالح، لا يمكن فكّه.",
    note: "مقطع الرابط يرمّز / و ? و & أيضاً. الرابط الكامل يتركها كما هي.",
  },
  en: {
    encode: "Encode",
    decode: "Decode",
    component: "URL segment (encodeURIComponent)",
    uri: "Full URL (encodeURI)",
    placeholderEncode: "https://example.com/search for tools",
    placeholderDecode: "https://example.com/%D8%A8%D8%AD%D8%AB",
    output: "Result",
    error: "This text has invalid encoding and cannot be decoded.",
    note: "A segment also encodes /, ? and &. A full URL leaves them as they are.",
  },
};

export function UrlEncoderTool() {
  const { lang } = useI18n();
  const L = text[lang];
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [encodeMode, setEncodeMode] = useState<UrlMode>("component");
  const [value, setValue] = useState("");

  const outcome = useMemo(() => {
    if (!value) return { ok: true as const, value: "" };
    return mode === "encode" ? { ok: true as const, value: encodeUrl(value, encodeMode) } : decodeUrl(value);
  }, [value, mode, encodeMode]);

  const output = outcome.ok ? outcome.value : "";

  return (
    <ToolShell slug="url-encoder">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "encode", label: L.encode },
                { value: "decode", label: L.decode },
              ]}
            />
            {mode === "encode" ? (
              <Segmented
                value={encodeMode}
                onChange={setEncodeMode}
                options={[
                  { value: "component", label: L.component },
                  { value: "uri", label: L.uri },
                ]}
              />
            ) : null}
          </div>
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={mode === "encode" ? L.placeholderEncode : L.placeholderDecode}
            dir="ltr"
            spellCheck={false}
            className="nx-input nx-textarea min-h-[240px] font-mono text-[12px]"
          />
        </div>

        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-muted">{L.output}</p>
            <CopyButton value={output} />
          </div>
          {!outcome.ok ? <ErrorNote>{L.error}</ErrorNote> : null}
          <div
            className="mt-2 min-h-[240px] whitespace-pre-wrap break-all rounded-xl border border-line bg-main/[0.02] p-3 font-mono text-[12px] leading-relaxed text-main"
            dir="ltr"
          >
            {output || <span className="text-soft">—</span>}
          </div>
          <p className="mt-2 text-[10.5px] leading-relaxed text-soft">{L.note}</p>
        </div>
      </div>
    </ToolShell>
  );
}
