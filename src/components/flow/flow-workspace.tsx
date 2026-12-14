"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Info, Plus, Save, Trash2, Workflow } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  FLOW_STORAGE_KEY,
  runFlow,
  stepDefs,
  stepLabel,
  type FlowStep,
  type SavedFlow,
  type StepOp,
} from "@/lib/flow/steps";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    input: "المدخل",
    output: "النتيجة",
    steps: "الخطوات",
    addStep: "أضف خطوة",
    run: "يعمل تلقائياً أثناء الكتابة",
    emptySteps: "لا خطوات بعد. أضف خطوة واحدة على الأقل.",
    save: "حفظ السير",
    saved: "المحفوظة",
    namePrompt: "اسم السير",
    noSaved: "لا سير محفوظ بعد.",
    remove: "حذف",
    up: "أعلى",
    down: "أسفل",
    failedAt: (index: number, label: string) => `فشلت الخطوة ${index + 1} (${label}) — تحقّق من المدخل.`,
    errors: {
      base64: "المدخل ليس Base64 صالحاً.",
      url: "المدخل فيه ترميز رابط غير صالح.",
      json: "المدخل ليس JSON صالحاً.",
    } as Record<string, string>,
    example: "مثال",
    exampleName: "تنظيف ثم ترميز",
    missingTitle: "ما ليس موجوداً بعد، ولماذا",
    missing: [
      "التشغيل التلقائي بحدث أو جدولة (مثل «كل صباح») — يحتاج خادماً وحسابات (المرحلة 8).",
      "خطوات الملفات والذكاء الاصطناعي (رفع ملف → تلخيص → اختبار) — تحتاج تخزيناً ومفتاح Gemini (المرحلتان 5 و6).",
      "مشاركة السير بين المستخدمين — تحتاج حسابات.",
    ],
    note: "السير يعمل بالكامل في متصفحك، ويُحفظ محلياً.",
  },
  en: {
    input: "Input",
    output: "Result",
    steps: "Steps",
    addStep: "Add a step",
    run: "Runs automatically as you type",
    emptySteps: "No steps yet. Add at least one.",
    save: "Save flow",
    saved: "Saved",
    namePrompt: "Flow name",
    noSaved: "No saved flows yet.",
    remove: "Remove",
    up: "Up",
    down: "Down",
    failedAt: (index: number, label: string) => `Step ${index + 1} (${label}) failed — check the input.`,
    errors: {
      base64: "The input is not valid Base64.",
      url: "The input has invalid URL encoding.",
      json: "The input is not valid JSON.",
    } as Record<string, string>,
    example: "Example",
    exampleName: "Clean then encode",
    missingTitle: "What is not built yet, and why",
    missing: [
      "Event or schedule triggers (like “every morning”) — need a server and accounts (phase 8).",
      "File and AI steps (upload → summarise → quiz) — need storage and a Gemini key (phases 5 and 6).",
      "Sharing flows between users — needs accounts.",
    ],
    note: "The flow runs entirely in your browser and is saved locally.",
  },
};

const EXAMPLE_STEPS: StepOp[] = ["trim", "removeEmpty", "collapse", "snake"];

export function FlowWorkspace() {
  const { lang } = useI18n();
  const L = text[lang];
  const [input, setInput] = useState("  أول سطر   فيه مسافات  \n\n  السطر الثاني  \n");
  const [steps, setSteps] = useState<FlowStep[]>([{ id: "s1", op: "trim" }]);
  const [saved, setSaved] = useState<SavedFlow[]>([]);
  const [nextOp, setNextOp] = useState<StepOp>("collapse");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FLOW_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedFlow[];
        if (Array.isArray(parsed)) setSaved(parsed);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const result = useMemo(() => runFlow(input, steps), [input, steps]);

  const persist = (next: SavedFlow[]) => {
    setSaved(next);
    try {
      window.localStorage.setItem(FLOW_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };

  const addStep = () => {
    setSteps((current) => [...current, { id: `${Date.now()}-${current.length}`, op: nextOp }]);
  };

  const move = (index: number, direction: -1 | 1) => {
    setSteps((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const saveFlow = () => {
    const name = window.prompt(L.namePrompt, L.exampleName);
    if (!name) return;
    persist([
      { id: `${Date.now()}`, name: name.slice(0, 60), steps, savedAt: Date.now() },
      ...saved,
    ].slice(0, 20));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <p className="mb-1.5 text-[11.5px] font-medium text-muted">{L.input}</p>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            dir="auto"
            className="nx-input nx-textarea min-h-[150px] font-mono text-[12px]"
            aria-label={L.input}
          />

          <div className="mt-3 flex items-center gap-2">
            <Workflow className="size-4 text-accent" />
            <p className="text-[11.5px] font-medium text-muted">{L.steps}</p>
            <span className="ms-auto text-[10px] text-soft">{L.run}</span>
          </div>

          <ol className="mt-2 flex flex-col gap-1.5">
            {steps.length === 0 ? (
              <li className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-[11.5px] text-soft">
                {L.emptySteps}
              </li>
            ) : (
              steps.map((step, index) => {
                const failed = result.failedAt === index;
                return (
                  <li
                    key={step.id}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2.5 py-1.5",
                      failed ? "border-danger/40 bg-danger/10" : "border-line bg-main/[0.02]",
                    )}
                  >
                    <span className="tabular grid size-5 shrink-0 place-items-center rounded-md border border-line text-[10px] text-soft">
                      {index + 1}
                    </span>
                    <select
                      value={step.op}
                      onChange={(event) =>
                        setSteps((current) =>
                          current.map((item) =>
                            item.id === step.id ? { ...item, op: event.target.value as StepOp } : item,
                          ),
                        )
                      }
                      className="nx-input nx-select flex-1 py-1 text-[11.5px]"
                      aria-label={`step ${index + 1}`}
                    >
                      {stepDefs.map((definition) => (
                        <option key={definition.op} value={definition.op}>
                          {lang === "ar" ? definition.ar : definition.en}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      aria-label={L.up}
                      className="shrink-0 rounded-md p-1 text-soft transition hover:text-main"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      aria-label={L.down}
                      className="shrink-0 rounded-md p-1 text-soft transition hover:text-main"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSteps((current) => current.filter((item) => item.id !== step.id))}
                      aria-label={L.remove}
                      className="shrink-0 rounded-md p-1 text-soft transition hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })
            )}
          </ol>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select
              value={nextOp}
              onChange={(event) => setNextOp(event.target.value as StepOp)}
              className="nx-input nx-select w-auto py-1.5 text-[11px]"
              aria-label={L.addStep}
            >
              {stepDefs.map((definition) => (
                <option key={definition.op} value={definition.op}>
                  {lang === "ar" ? definition.ar : definition.en}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addStep}
              className="inline-flex items-center gap-1 rounded-xl border border-line px-2.5 py-1.5 text-[11px] font-medium text-main transition hover:border-line-strong"
            >
              <Plus className="size-3.5 text-accent" />
              {L.addStep}
            </button>
            <button
              type="button"
              onClick={saveFlow}
              disabled={steps.length === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-line px-2.5 py-1.5 text-[11px] text-muted transition hover:text-main disabled:opacity-40"
            >
              <Save className="size-3.5" />
              {L.save}
            </button>
            <button
              type="button"
              onClick={() => {
                setSteps(EXAMPLE_STEPS.map((op, index) => ({ id: `ex${index}`, op })));
                setInput("  أول سطر   فيه مسافات  \n\n  السطر الثاني  \n");
              }}
              className="ms-auto rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
            >
              {L.example}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11.5px] font-medium text-muted">{L.output}</p>
              <CopyButton value={result.output} />
            </div>
            {result.failedAt !== null ? (
              <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] leading-relaxed text-danger">
                {L.failedAt(result.failedAt, stepLabel(steps[result.failedAt]?.op ?? "trim", lang))}
                {result.message ? ` ${L.errors[result.message] ?? ""}` : ""}
              </p>
            ) : (
              <pre
                className="max-h-[260px] min-h-[140px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-main/[0.02] p-3 font-mono text-[11.5px] leading-relaxed text-main"
                dir="auto"
              >
                {result.output || "—"}
              </pre>
            )}
            <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-soft">
              <Info className="mt-0.5 size-3 shrink-0" />
              {L.note}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.saved}</p>
            {saved.length === 0 ? (
              <p className="mt-2 text-[11px] text-soft">{L.noSaved}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {saved.map((flow) => (
                  <li key={flow.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSteps(flow.steps)}
                      className="min-w-0 flex-1 rounded-lg border border-line bg-main/[0.02] px-2 py-1.5 text-start text-[11.5px] text-main transition hover:border-line-strong"
                    >
                      <span className="block truncate">{flow.name}</span>
                      <span className="tabular block text-[10px] text-soft">{flow.steps.length} steps</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => persist(saved.filter((item) => item.id !== flow.id))}
                      aria-label={L.remove}
                      className="shrink-0 rounded-md p-1 text-soft transition hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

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
