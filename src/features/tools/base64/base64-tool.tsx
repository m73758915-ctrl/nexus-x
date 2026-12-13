"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { ErrorNote, Segmented, Toggle } from "@/components/ui/controls";
import { decodeBase64, encodeBase64 } from "@/lib/tools/encoding";

const text = {
  ar: {
    encode: "ترميز",
    decode: "فك الترميز",
    urlSafe: "نسخة آمنة للروابط (بدون + و /)",
    inputEncode: "النص الأصلي",
    inputDecode: "نص Base64",
    output: "النتيجة",
    placeholderEncode: "اكتب نصاً… يدعم العربية والإيموجي",
    placeholderDecode: "الصق نص Base64…",
    errInvalid: "هذا ليس نص Base64 صالحاً.",
    errChars: "يحتوي على محارف غير مسموحة في Base64.",
    errLength: "طول النص غير صحيح لترميز Base64.",
    size: "الحجم",
    bytes: "بايت",
  },
  en: {
    encode: "Encode",
    decode: "Decode",
    urlSafe: "URL-safe output (no + or /)",
    inputEncode: "Plain text",
    inputDecode: "Base64 text",
    output: "Result",
    placeholderEncode: "Type text… Arabic and emoji supported",
    placeholderDecode: "Paste Base64 text…",
    errInvalid: "This is not valid Base64.",
    errChars: "It contains characters that Base64 does not allow.",
    errLength: "The length is not valid for Base64.",
    size: "Size",
    bytes: "bytes",
  },
};

export function Base64Tool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const [value, setValue] = useState("");

  const outcome = useMemo(() => {
    if (!value) return { ok: true as const, value: "" };
    if (mode === "encode") return { ok: true as const, value: encodeBase64(value, urlSafe) };
    return decodeBase64(value);
  }, [value, mode, urlSafe]);

  const output = outcome.ok ? outcome.value : "";
  const errorText = !outcome.ok
    ? outcome.error === "chars"
      ? L.errChars
      : outcome.error === "length"
        ? L.errLength
        : L.errInvalid
    : "";

  return (
    <ToolShell slug="base64">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "encode", label: L.encode },
                { value: "decode", label: L.decode },
              ]}
            />
            {mode === "encode" ? <Toggle checked={urlSafe} onChange={setUrlSafe} label={L.urlSafe} /> : null}
          </div>
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={mode === "encode" ? L.placeholderEncode : L.placeholderDecode}
            dir="auto"
            spellCheck={false}
            className="nx-input nx-textarea min-h-[260px] font-mono text-[12px]"
            aria-label={mode === "encode" ? L.inputEncode : L.inputDecode}
          />
        </div>

        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-muted">{L.output}</p>
            <CopyButton value={output} />
          </div>
          {errorText ? <ErrorNote>{errorText}</ErrorNote> : null}
          <div
            className="mt-2 min-h-[260px] whitespace-pre-wrap break-all rounded-xl border border-line bg-main/[0.02] p-3 font-mono text-[12px] leading-relaxed text-main"
            dir="ltr"
          >
            {output || <span className="text-soft">—</span>}
          </div>
          <p className="mt-2 text-[10.5px] text-soft">
            {L.size}: <span className="tabular">{formatNumber(new Blob([output]).size)}</span> {L.bytes}
          </p>
        </div>
      </div>
    </ToolShell>
  );
}
