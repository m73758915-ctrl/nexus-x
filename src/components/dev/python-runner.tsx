"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useAutoGrow } from "@/lib/ui/autogrow";

const examples = {
  ar: 'from math import sqrt\n\nvalues = [4, 9, 16]\nprint("الجذور:")\nprint([sqrt(n) for n in values])\nprint("المجموع:", sum(values))',
  en: 'from math import sqrt\n\nvalues = [4, 9, 16]\nprint("Roots:", [sqrt(n) for n in values])\nprint("Sum:", sum(values))',
};
const copy = {
  ar: {
    note: "شغّل أمثلة Python 3 القصيرة باستخدام Skulpt داخل المتصفح. عند أول تشغيل يُنزَّل المشغّل من هذا الموقع (نحو 1 ميغابايت قبل الضغط)، ثم يعمل بلا إنترنت إذا احتفظ به المتصفح. كودك لا يُرسل إلى أي خادم.",
    limits: "ليس CPython كاملاً: لا pip أو اتصال بالشبكة أو إدخال تفاعلي. يعمل مع أساسيات اللغة وبعض الوحدات مثل math.",
    example: "مثال", run: "شغّل", stop: "أوقف", output: "المخرجات", loading: "جارٍ تحميل مشغّل Python…",
    running: "جارٍ التنفيذ…", empty: "المخرجات تظهر هنا.", done: "تم التنفيذ.", error: "توقّف التنفيذ بسبب خطأ في الكود.",
    failed: "لم يبدأ مشغّل Python. جرّب مرة عبر الإنترنت لتحميله.", timeout: "توقّف التنفيذ لأنه استغرق وقتاً طويلاً.", stopped: "أوقفت التنفيذ.", clipped: "اختُصرت المخرجات الطويلة.",
  },
  en: {
    note: "Run short Python 3 examples with Skulpt in your browser. The first run downloads the runtime from this site (about 1 MB before compression). Later runs work offline if your browser keeps it. Your code is not sent to a server.",
    limits: "This is not full CPython: no pip, network access or interactive input. It supports the basics and selected modules such as math.",
    example: "Example", run: "Run", stop: "Stop", output: "Output", loading: "Loading the Python runtime…",
    running: "Running…", empty: "Output appears here.", done: "Finished.", error: "Python stopped with an error.",
    failed: "Python could not start. Try once online to download the runtime.", timeout: "The run took too long and was stopped.", stopped: "Run stopped.", clipped: "Long output was cut short.",
  },
} as const;

type Status = "empty" | "loading" | "running" | "done" | "error" | "failed" | "timeout" | "stopped";

export function PythonRunner() {
  const { lang } = useI18n();
  const L = copy[lang];
  const [draft, setDraft] = useState<string | null>(null);
  const code = draft ?? examples[lang];
  const codeRef = useAutoGrow(code, 420);
  const [status, setStatus] = useState<Status>("empty");
  const [output, setOutput] = useState("");
  const [clipped, setClipped] = useState(false);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = status === "loading" || status === "running";
  function clean() {
    worker.current?.terminate();
    worker.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }
  useEffect(() => clean, []);

  function run() {
    clean();
    setStatus("loading");
    setOutput("");
    setClipped(false);
    try {
      const active = new Worker('/python-runtime/1.2.0/runner.js');
      worker.current = active;
      const finish = (next: Status) => { clean(); setStatus(next); };
      timer.current = setTimeout(() => finish("failed"), 25000);
      active.onerror = () => finish("failed");
      active.onmessage = ({ data }) => {
        if (active !== worker.current) return;
        if (data.status === "running") {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => finish("timeout"), 3500);
          setStatus("running");
        } else if (data.status === "ok" || data.status === "error" || data.status === "timeout") {
          setOutput(String(data.output ?? "") + (data.detail ? `\n${data.detail}` : ""));
          setClipped(data.clipped === true);
          finish(data.status === "ok" ? "done" : data.status);
        }
      };
      active.postMessage({ code });
    } catch {
      clean();
      setStatus("failed");
    }
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <p className="nx-sm rounded-xl border border-line bg-panel p-3 leading-relaxed text-muted lg:col-span-2">{L.note} {L.limits}</p>
      <div className="nx-glass min-w-0 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="nexus-python-code" className="nx-xs text-muted">Python 3</label>
          <button type="button" className="nx-ghost rounded-lg px-2 py-1 nx-xs" onClick={() => setDraft(null)}>{L.example}</button>
        </div>
        <textarea ref={codeRef} id="nexus-python-code" value={code} onChange={(event) => setDraft(event.target.value)} maxLength={16000} spellCheck={false} dir="ltr" className="nx-input nx-textarea min-h-[180px] resize-none font-mono text-[12px]" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy || !code.trim()} onClick={run} className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 nx-xs disabled:opacity-50"><Play className="size-4" />{L.run}</button>
          {busy ? <button type="button" onClick={() => { clean(); setStatus("stopped"); }} className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-2 nx-xs"><Square className="size-3" />{L.stop}</button> : null}
        </div>
      </div>
      <div className="nx-glass min-w-0 p-3">
        <h3 className="nx-xs font-semibold text-main">{L.output}</h3>
        <p className="nx-xs mt-1 text-soft" role="status" data-python-status={status}>{L[status]} {clipped ? L.clipped : ""}</p>
        {output ? <pre dir="ltr" data-python-output className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-main/[0.03] p-2 text-start font-mono text-xs text-main">{output}</pre> : null}
      </div>
    </div>
  );
}
