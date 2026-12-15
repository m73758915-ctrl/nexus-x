"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Code2, Info, Play, RotateCcw, Terminal } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { buildPreviewHtml, buildRunnerHtml } from "@/lib/dev/sandbox";
import { PythonRunner } from "@/components/dev/python-runner";
import { useAutoGrow } from "@/lib/ui/autogrow";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    tabs: { js: "JavaScript", python: "Python", html: "HTML / CSS", regex: "تعبيرات نمطية" },
    run: "شغّل",
    rerun: "إعادة تشغيل",
    clear: "مسح المخرجات",
    output: "المخرجات",
    emptyOutput: "اضغط «شغّل» لتنفيذ الكود.",
    sandboxNote:
      "الكود يعمل داخل إطار معزول (sandbox) لا يصل إلى هذا الموقع ولا إلى بياناتك. تجنّب الحلقات اللانهائية، فقد تتجمّد الصفحة.",
    htmlNote: "اكتب HTML/CSS وشاهد النتيجة مباشرة في إطار معزول. المعاينة تحت تعرض هذا الكود نفسه وتتحدّث مع كل تعديل.",
    regexPattern: "النمط",
    regexFlags: "الأعلام (g i m s u y)",
    regexText: "النص للاختبار",
    regexMatches: "النتائج",
    regexNone: "لا تطابق.",
    regexInvalid: "التعبير غير صالح.",
    example: "مثال",
  },
  en: {
    tabs: { js: "JavaScript", python: "Python", html: "HTML / CSS", regex: "Regex" },
    run: "Run",
    rerun: "Run again",
    clear: "Clear output",
    output: "Output",
    emptyOutput: "Press “Run” to execute the code.",
    sandboxNote:
      "Code runs inside an isolated sandbox frame with no access to this site or your data. Avoid infinite loops, which may freeze the page.",
    htmlNote: "Write HTML/CSS and see the result live in an isolated frame. The preview below shows this exact code and updates on every change.",
    regexPattern: "Pattern",
    regexFlags: "Flags (g i m s u y)",
    regexText: "Test text",
    regexMatches: "Matches",
    regexNone: "No match.",
    regexInvalid: "Invalid expression.",
    example: "Example",
  },
};

type Tab = "js" | "python" | "html" | "regex";
const JS_EXAMPLE = {
  ar: `const numbers = [3, 8, 1, 9, 4];
const sorted = [...numbers].sort((a, b) => a - b);
console.log("مرتبة:", sorted);
console.log("المجموع:", numbers.reduce((a, b) => a + b, 0));
console.log("الأكبر:", Math.max(...numbers));`,
  en: `const numbers = [3, 8, 1, 9, 4];
const sorted = [...numbers].sort((a, b) => a - b);
console.log("sorted:", sorted);
console.log("total:", numbers.reduce((a, b) => a + b, 0));
console.log("largest:", Math.max(...numbers));`,
};

const HTML_EXAMPLE = {
  ar: `<div style="font-family:system-ui;padding:24px;background:#0b0f22;color:#eef1fb;border-radius:16px">
  <h2 style="margin:0 0 8px">NEXUS X</h2>
  <p style="margin:0;color:#9aa4c9">عدّل هذا الملف وشاهد النتيجة فوراً.</p>
</div>`,
  en: `<div style="font-family:system-ui;padding:24px;background:#0b0f22;color:#eef1fb;border-radius:16px">
  <h2 style="margin:0 0 8px">NEXUS X</h2>
  <p style="margin:0;color:#9aa4c9">Edit this file and watch the result instantly.</p>
</div>`,
};

export function DevWorkspace({ nonce }: { nonce: string }) {
  const { lang } = useI18n();
  const { theme } = useTheme();
  const L = text[lang];
  const [tab, setTab] = useState<Tab>("js");
  const [code, setCode] = useState(JS_EXAMPLE[lang]);
  const [html, setHtml] = useState(HTML_EXAMPLE[lang]);
  const [runId, setRunId] = useState(0);
  const [runnerNonce, setRunnerNonce] = useState(nonce);

  // The sample code follows the interface language, including after a switch.
  const sampleLang = useRef(lang);
  useEffect(() => {
    if (sampleLang.current === lang) return;
    sampleLang.current = lang;
    setCode(JS_EXAMPLE[lang]);
    setHtml(HTML_EXAMPLE[lang]);
    setSample(lang === "ar" ? "أحمد 95\nسارة 88\nليان 91" : "Ahmed 95\nSara 88\nLayan 91");
  }, [lang]);

  // Both code boxes grow with their content, so no sample is cut off mid-tag.
  const codeRef = useAutoGrow(code);
  const htmlRef = useAutoGrow(html);

  const [pattern, setPattern] = useState("(\\p{L}+)\\s+(\\d+)");
  const [flags, setFlags] = useState("gu");
  const [sample, setSample] = useState(
    lang === "ar" ? "أحمد 95\nسارة 88\nليان 91" : "Ahmed 95\nSara 88\nLayan 91",
  );

  const run = useCallback(() => {
    // A soft navigation may carry a nonce different from the active document.
    setRunnerNonce(document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce || nonce);
    setRunId((value) => value + 1);
  }, [nonce]);

  const regex = useMemo(() => {
    if (!pattern) return { ok: true as const, matches: [] as { text: string; index: number }[] };
    try {
      const expression = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
      const matches: { text: string; index: number }[] = [];
      let match: RegExpExecArray | null;
      let guard = 0;
      while ((match = expression.exec(sample)) !== null && guard < 500) {
        matches.push({ text: match[0], index: match.index });
        if (match[0] === "") expression.lastIndex += 1;
        guard += 1;
      }
      return { ok: true as const, matches };
    } catch {
      return { ok: false as const, matches: [] };
    }
  }, [pattern, flags, sample]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
          {(["js", "python", "html", "regex"] as Tab[]).map((value) => (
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
        {tab === "js" ? <p className="ms-auto flex items-center gap-1.5 text-[12px] text-soft">
          <Info className="size-3.5 shrink-0" />
          {L.sandboxNote}
        </p> : null}
      </div>

      {tab === "js" ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-2">
              <Code2 className="size-4 text-accent" />
              <span className="text-[12px] font-medium text-muted">JavaScript</span>
              <button
                type="button"
                onClick={() => setCode(JS_EXAMPLE[lang])}
                className="ms-auto rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-main"
              >
                {L.example}
              </button>
            </div>
            <textarea
              ref={codeRef}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              spellCheck={false}
              dir="ltr"
              className="nx-input nx-textarea min-h-[220px] resize-none font-mono text-[12px]"
              aria-label="JavaScript"
            />
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={run}
                className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 py-2 text-[12px] font-semibold transition"
              >
                <Play className="size-3.5" />
                {L.run}
              </button>
              <button
                type="button"
                onClick={() => setRunId(0)}
                className="inline-flex items-center gap-1 rounded-xl border border-line px-2.5 py-2 text-[12px] text-soft transition hover:text-main"
              >
                <RotateCcw className="size-3" />
                {L.clear}
              </button>
              <span className="ms-auto text-[12px] text-soft">sandbox: allow-scripts</span>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-2">
              <Terminal className="size-4 text-accent-2" />
              <span className="text-[12px] font-medium text-muted">{L.output}</span>
            </div>
            {runId === 0 ? (
              <div className="min-h-[260px] border-t border-line p-3 text-[12px] text-soft">
                {L.emptyOutput}
              </div>
            ) : (
              <iframe
                key={runId}
                title="sandbox"
                sandbox="allow-scripts"
                srcDoc={buildRunnerHtml(code, theme, runnerNonce, lang)}
                className="h-[260px] w-full rounded-xl border border-line bg-main/[0.03]"
                dir="ltr"
              />
            )}
          </div>
        </div>
      ) : tab === "python" ? (
        <PythonRunner />
      ) : tab === "html" ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-2">
              <Code2 className="size-4 text-accent" />
              <span className="text-[12px] font-medium text-muted">HTML / CSS</span>
              <button
                type="button"
                onClick={() => setHtml(HTML_EXAMPLE[lang])}
                className="ms-auto rounded-lg border border-line px-2 py-1 text-[12px] text-soft transition hover:text-main"
              >
                {L.example}
              </button>
            </div>
            <textarea
              ref={htmlRef}
              value={html}
              onChange={(event) => setHtml(event.target.value)}
              spellCheck={false}
              dir="ltr"
              className="nx-input nx-textarea min-h-[220px] resize-none font-mono text-[12px]"
              aria-label="HTML"
              data-dev-html-editor
            />
          </div>
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <p className="mb-2 text-[12px] font-medium text-muted">{L.htmlNote}</p>
            <iframe
              title="HTML / CSS"
              sandbox=""
              srcDoc={buildPreviewHtml(html, theme)}
              className="h-[300px] w-full rounded-xl border border-line bg-white"
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <label className="mb-1.5 block text-[12px] font-medium text-muted" htmlFor="dev-regex">
              {L.regexPattern}
            </label>
            <input
              id="dev-regex"
              value={pattern}
              onChange={(event) => setPattern(event.target.value)}
              dir="ltr"
              spellCheck={false}
              className="nx-input font-mono text-[12px]"
            />
            <label className="mb-1.5 mt-2 block text-[12px] font-medium text-muted" htmlFor="dev-flags">
              {L.regexFlags}
            </label>
            <input
              id="dev-flags"
              value={flags}
              onChange={(event) => setFlags(event.target.value.replace(/[^gimsuyd]/gu, ""))}
              dir="ltr"
              spellCheck={false}
              className="nx-input font-mono text-[12px]"
            />
            <label className="mb-1.5 mt-2 block text-[12px] font-medium text-muted" htmlFor="dev-sample">
              {L.regexText}
            </label>
            <textarea
              id="dev-sample"
              value={sample}
              onChange={(event) => setSample(event.target.value)}
              dir="auto"
              className="nx-input nx-textarea min-h-[140px] font-mono text-[12px]"
            />
          </div>
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <p className="mb-2 text-[12px] font-medium text-muted">
              {L.regexMatches}
              {regex.ok ? (
                <span className="tabular ms-1.5 text-soft">({regex.matches.length})</span>
              ) : null}
            </p>
            {!regex.ok ? (
              <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
                {L.regexInvalid}
              </p>
            ) : regex.matches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12px] text-soft">
                {L.regexNone}
              </p>
            ) : (
              <ul className="flex max-h-[280px] flex-col gap-1 overflow-auto">
                {regex.matches.map((match, index) => (
                  <li
                    key={`${match.index}-${index}`}
                    className="flex items-center gap-2 rounded-lg border border-line bg-main/[0.02] px-2.5 py-1.5"
                  >
                    <span className="tabular shrink-0 text-[12px] text-soft">#{index + 1}</span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[12px] text-main" dir="auto">
                      {match.text}
                    </span>
                    <span className="tabular shrink-0 text-[12px] text-soft">@{match.index}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
