"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Code2, Info, Play, RotateCcw, Terminal } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { buildPreviewHtml, buildRunnerHtml } from "@/lib/dev/sandbox";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    tabs: { js: "JavaScript", html: "HTML / CSS", regex: "تعبيرات نمطية" },
    run: "شغّل",
    rerun: "إعادة تشغيل",
    clear: "مسح المخرجات",
    output: "المخرجات",
    emptyOutput: "اضغط «شغّل» لتنفيذ الكود.",
    sandboxNote:
      "الكود يعمل داخل إطار معزول (sandbox) لا يصل إلى هذا الموقع ولا إلى بياناتك. حلقة لا نهائية قد تجمّد المعاينة فقط؛ اضغط «إعادة تشغيل».",
    pythonMissing:
      "تشغيل Python غير مضمّن: يحتاج بيئة معزولة على الخادم أو Pyodide (~10 ميغا)، وكلاهما خارج هذه المرحلة.",
    htmlNote: "اكتب HTML/CSS وشاهد النتيجة مباشرة في إطار معزول.",
    regexPattern: "النمط",
    regexFlags: "الأعلام (g i m s u y)",
    regexText: "النص للاختبار",
    regexMatches: "النتائج",
    regexNone: "لا تطابق.",
    regexInvalid: "التعبير غير صالح.",
    example: "مثال",
    missingTitle: "ما ليس موجوداً بعد، ولماذا",
    missing: [
      "تشغيل Python — يحتاج بيئة تنفيذ معزولة على الخادم (المرحلة 7).",
      "حفظ المشاريع وشرح الأخطاء بالـ AI — يحتاج حسابات ومفتاح Gemini (المرحلتان 5 و6).",
      "تلوين الصيغة الكامل (Monaco) — الآن محرر بسيط بلا إكمال تلقائي.",
    ],
  },
  en: {
    tabs: { js: "JavaScript", html: "HTML / CSS", regex: "Regex" },
    run: "Run",
    rerun: "Run again",
    clear: "Clear output",
    output: "Output",
    emptyOutput: "Press “Run” to execute the code.",
    sandboxNote:
      "Code runs inside an isolated sandbox frame with no access to this site or your data. An infinite loop can freeze the preview only; press “Run again”.",
    pythonMissing: "Python is not included: it needs a server-side sandbox or Pyodide (~10 MB), both out of scope for this phase.",
    htmlNote: "Write HTML/CSS and see the result live in an isolated frame.",
    regexPattern: "Pattern",
    regexFlags: "Flags (g i m s u y)",
    regexText: "Test text",
    regexMatches: "Matches",
    regexNone: "No match.",
    regexInvalid: "Invalid expression.",
    example: "Example",
    missingTitle: "What is not built yet, and why",
    missing: [
      "Running Python — needs an isolated server-side runtime (phase 7).",
      "Saving projects and AI error explanations — need accounts and a Gemini key (phases 5 and 6).",
      "Full syntax highlighting (Monaco) — a plain editor for now, no autocomplete.",
    ],
  },
};

type Tab = "js" | "html" | "regex";
const JS_EXAMPLE = `const numbers = [3, 8, 1, 9, 4];
const sorted = [...numbers].sort((a, b) => a - b);
console.log("مرتبة:", sorted);
console.log("المجموع:", numbers.reduce((a, b) => a + b, 0));
console.log("الأكبر:", Math.max(...numbers));`;

const HTML_EXAMPLE = `<div style="font-family:system-ui;padding:24px;background:#0b0f22;color:#eef1fb;border-radius:16px">
  <h2 style="margin:0 0 8px">NEXUS X</h2>
  <p style="margin:0;color:#9aa4c9">عدّل هذا الملف وشاهد النتيجة فوراً.</p>
</div>`;

export function DevWorkspace() {
  const { lang } = useI18n();
  const { theme } = useTheme();
  const L = text[lang];
  const [tab, setTab] = useState<Tab>("js");
  const [code, setCode] = useState(JS_EXAMPLE);
  const [html, setHtml] = useState(HTML_EXAMPLE);
  const [runId, setRunId] = useState(0);

  const [pattern, setPattern] = useState("(\\p{L}+)\\s+(\\d+)");
  const [flags, setFlags] = useState("gu");
  const [sample, setSample] = useState("أحمد 95\nسارة 88\nليان 91");

  const run = useCallback(() => {
    setRunId((value) => value + 1);
  }, []);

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
        <div role="tablist" className="inline-flex gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
          {(["js", "html", "regex"] as Tab[]).map((value) => (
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
          {L.sandboxNote}
        </p>
      </div>

      {tab === "js" ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-2">
              <Code2 className="size-4 text-accent" />
              <span className="text-[11.5px] font-medium text-muted">JavaScript</span>
              <button
                type="button"
                onClick={() => setCode(JS_EXAMPLE)}
                className="ms-auto rounded-lg border border-line px-2 py-1 text-[10px] text-soft transition hover:text-main"
              >
                {L.example}
              </button>
            </div>
            <textarea
              value={code}
              onChange={(event) => setCode(event.target.value)}
              spellCheck={false}
              dir="ltr"
              className="nx-input nx-textarea min-h-[260px] font-mono text-[12px]"
              aria-label="JavaScript"
            />
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={run}
                className="nx-btn-glow inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:opacity-95"
              >
                <Play className="size-3.5" />
                {L.run}
              </button>
              <button
                type="button"
                onClick={() => setRunId(0)}
                className="inline-flex items-center gap-1 rounded-xl border border-line px-2.5 py-2 text-[11px] text-soft transition hover:text-main"
              >
                <RotateCcw className="size-3" />
                {L.clear}
              </button>
              <span className="ms-auto text-[10px] text-soft">sandbox: allow-scripts</span>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-2">
              <Terminal className="size-4 text-accent-2" />
              <span className="text-[11.5px] font-medium text-muted">{L.output}</span>
            </div>
            {runId === 0 ? (
              <div className="min-h-[260px] rounded-xl border border-line bg-main/[0.03] p-3 text-[11.5px] text-soft">
                {L.emptyOutput}
              </div>
            ) : (
              <iframe
                key={runId}
                title="sandbox"
                sandbox="allow-scripts"
                srcDoc={buildRunnerHtml(code, theme)}
                className="h-[260px] w-full rounded-xl border border-line bg-main/[0.03]"
                dir="ltr"
              />
            )}
            <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-soft">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />
              {L.pythonMissing}
            </p>
          </div>
        </div>
      ) : tab === "html" ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-2">
              <Code2 className="size-4 text-accent" />
              <span className="text-[11.5px] font-medium text-muted">HTML / CSS</span>
              <button
                type="button"
                onClick={() => setHtml(HTML_EXAMPLE)}
                className="ms-auto rounded-lg border border-line px-2 py-1 text-[10px] text-soft transition hover:text-main"
              >
                {L.example}
              </button>
            </div>
            <textarea
              value={html}
              onChange={(event) => setHtml(event.target.value)}
              spellCheck={false}
              dir="ltr"
              className="nx-input nx-textarea min-h-[280px] font-mono text-[12px]"
              aria-label="HTML"
            />
          </div>
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <p className="mb-2 text-[11.5px] font-medium text-muted">{L.htmlNote}</p>
            <iframe
              title="preview"
              sandbox="allow-scripts"
              srcDoc={buildPreviewHtml(html, theme)}
              className="h-[300px] w-full rounded-xl border border-line bg-white"
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <label className="mb-1.5 block text-[11px] font-medium text-muted" htmlFor="dev-regex">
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
            <label className="mb-1.5 mt-2 block text-[11px] font-medium text-muted" htmlFor="dev-flags">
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
            <label className="mb-1.5 mt-2 block text-[11px] font-medium text-muted" htmlFor="dev-sample">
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
            <p className="mb-2 text-[11.5px] font-medium text-muted">
              {L.regexMatches}
              {regex.ok ? (
                <span className="tabular ms-1.5 text-soft">({regex.matches.length})</span>
              ) : null}
            </p>
            {!regex.ok ? (
              <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">
                {L.regexInvalid}
              </p>
            ) : regex.matches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[11.5px] text-soft">
                {L.regexNone}
              </p>
            ) : (
              <ul className="flex max-h-[280px] flex-col gap-1 overflow-auto">
                {regex.matches.map((match, index) => (
                  <li
                    key={`${match.index}-${index}`}
                    className="flex items-center gap-2 rounded-lg border border-line bg-main/[0.02] px-2.5 py-1.5"
                  >
                    <span className="tabular shrink-0 text-[10px] text-soft">#{index + 1}</span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[11.5px] text-main" dir="auto">
                      {match.text}
                    </span>
                    <span className="tabular shrink-0 text-[10px] text-soft">@{match.index}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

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
