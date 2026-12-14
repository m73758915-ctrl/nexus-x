"use client";

import { useCallback, useMemo, useState } from "react";
import { Delete, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { evaluateExpression, formatNumber, type AngleMode, type MathError } from "@/lib/tools/math";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    deg: "درجات",
    rad: "راديان",
    clear: "مسح",
    equals: "يساوي",
    history: "السجل",
    empty: "لا شيء بعد",
    result: "النتيجة",
    placeholder: "اكتب تعبيراً هنا…",
    hint: "يدعم الدوال المثلثية واللوغاريتمات والجذور والأسس والمضروب، ويمكنك الكتابة من لوحة المفاتيح مباشرة.",
    errors: {
      empty: "اكتب تعبيراً أولاً.",
      syntax: "التعبير غير مكتمل أو فيه خطأ في الصياغة.",
      "divide-by-zero": "لا يمكن القسمة على صفر.",
      domain: "القيمة خارج نطاق هذه الدالة.",
      overflow: "النتيجة أكبر من أن تُحسب.",
      factorial: "المضروب يحتاج عدداً صحيحاً غير سالب.",
      unknown: "اسم دالة غير معروف.",
    } as Record<MathError, string>,
  },
  en: {
    deg: "Degrees",
    rad: "Radians",
    clear: "Clear",
    equals: "Equals",
    history: "History",
    empty: "Nothing yet",
    result: "Result",
    placeholder: "Type an expression, e.g. 2sin(30)+sqrt(9)",
    hint: "Trig, logs, roots, powers and factorials. You can type straight from the keyboard.",
    errors: {
      empty: "Type an expression first.",
      syntax: "The expression is incomplete or malformed.",
      "divide-by-zero": "Cannot divide by zero.",
      domain: "That value is outside this function's domain.",
      overflow: "The result is too large to compute.",
      factorial: "Factorial needs a whole, non-negative number.",
      unknown: "Unknown function name.",
    } as Record<MathError, string>,
  },
};

const keys: {
  label: string;
  insert?: string;
  action?: "clear" | "back" | "equals";
  accent?: boolean;
}[] = [
  { label: "sin", insert: "sin(" },
  { label: "cos", insert: "cos(" },
  { label: "tan", insert: "tan(" },
  { label: "(", insert: "(" },
  { label: ")", insert: ")" },
  { label: "log", insert: "log(" },
  { label: "ln", insert: "ln(" },
  { label: "√", insert: "sqrt(" },
  { label: "^", insert: "^" },
  { label: "!", insert: "!" },
  { label: "7", insert: "7" },
  { label: "8", insert: "8" },
  { label: "9", insert: "9" },
  { label: "÷", insert: "/" },
  { label: "⌫", action: "back" },
  { label: "4", insert: "4" },
  { label: "5", insert: "5" },
  { label: "6", insert: "6" },
  { label: "×", insert: "*" },
  { label: "C", action: "clear" },
  { label: "1", insert: "1" },
  { label: "2", insert: "2" },
  { label: "3", insert: "3" },
  { label: "−", insert: "-" },
  { label: "π", insert: "π" },
  { label: "0", insert: "0" },
  { label: ".", insert: "." },
  { label: "e", insert: "e" },
  { label: "+", insert: "+" },
  { label: "=", action: "equals", accent: true },
];

/** The value a function key should wrap: a number, a constant, or a bracketed group. */
function trailingOperand(expression: string): string {
  const trimmed = expression.trimEnd();
  if (!trimmed) return "";
  const last = trimmed[trimmed.length - 1];

  if (last === ")") {
    let depth = 0;
    for (let index = trimmed.length - 1; index >= 0; index -= 1) {
      if (trimmed[index] === ")") depth += 1;
      else if (trimmed[index] === "(") {
        depth -= 1;
        if (depth === 0) {
          const start = index > 0 && /[a-z]/i.test(trimmed[index - 1]) ? index - 1 : index;
          return trimmed.slice(Math.max(0, start));
        }
      }
    }
    return "";
  }

  const numberMatch = trimmed.match(/[0-9.]+$/u);
  if (numberMatch) return numberMatch[0];
  if (last === "π" || last === "e") return last;
  return "";
}

export function ScientificCalculatorTool() {
  const { lang, t } = useI18n();
  const L = text[lang];
  const [expression, setExpression] = useState("");
  const [mode, setMode] = useState<AngleMode>("deg");
  const [ans, setAns] = useState(0);
  const [error, setError] = useState<MathError | null>(null);
  const [history, setHistory] = useState<{ expr: string; value: number }[]>([]);

  const preview = useMemo(() => {
    if (!expression.trim()) return null;
    return evaluateExpression(expression, mode, ans);
  }, [expression, mode, ans]);

  const commit = useCallback(() => {
    if (!expression.trim()) {
      setError("empty");
      return;
    }
    const result = evaluateExpression(expression, mode, ans);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setAns(result.value);
    setHistory((current) => [{ expr: expression, value: result.value }, ...current].slice(0, 6));
    setExpression(formatNumber(result.value, 10));
  }, [expression, mode, ans]);

  const press = (key: (typeof keys)[number]) => {
    if (key.action === "clear") {
      setExpression("");
      setError(null);
      return;
    }
    if (key.action === "back") {
      setExpression((current) => current.slice(0, -1));
      return;
    }
    if (key.action === "equals") {
      commit();
      return;
    }
    if (key.insert) {
      setError(null);
      const insert = key.insert;
      const isFunction = insert.endsWith("(");
      setExpression((current) => {
        if (!isFunction) return current + insert;
        // A function pressed after a value wraps that value: 81 then sqrt -> sqrt(81).
        const operand = trailingOperand(current);
        if (!operand) return current + insert;
        return current.slice(0, current.length - operand.length) + insert + operand + ")";
      });
    }
  };

  const resultText = preview && preview.ok ? formatNumber(preview.value, 10) : "0";

  return (
    <ToolShell slug="scientific-calculator">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
          <div className="rounded-xl border border-line bg-main/[0.03] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-line p-0.5">
                {(["deg", "rad"] as AngleMode[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setMode(option)}
                    aria-pressed={mode === option}
                    className={cn(
                      "rounded-md px-2 py-1 text-[10.5px] font-semibold transition",
                      mode === option ? "bg-accent/20 text-main" : "text-soft hover:text-main",
                    )}
                  >
                    {option === "deg" ? L.deg : L.rad}
                  </button>
                ))}
              </div>
              <CopyButton value={resultText} className="border-0 px-1.5 py-1" />
            </div>

            <input
              value={expression}
              onChange={(event) => {
                setExpression(event.target.value);
                setError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commit();
                }
                if (event.key === "Escape") {
                  setExpression("");
                  setError(null);
                }
              }}
              placeholder={L.placeholder}
              dir="ltr"
              spellCheck={false}
              className="mt-2 w-full bg-transparent font-mono text-sm text-main outline-none placeholder:text-soft/70"
              aria-label={L.result}
            />

            <p
              className="tabular mt-1 min-h-[2.2rem] truncate text-end font-mono text-2xl font-semibold text-main"
              dir="ltr"
            >
              {preview && !preview.ok ? "" : resultText}
            </p>
            {error ? <p className="mt-1 text-[11px] text-danger">{L.errors[error]}</p> : null}
            {!error && preview && !preview.ok && expression.trim() ? (
              <p className="mt-1 text-[11px] text-soft">{L.errors[preview.error]}</p>
            ) : null}
          </div>

          <div className="mt-3 grid grid-cols-5 gap-1.5">
            {keys.map((key) => (
              <button
                key={key.label}
                type="button"
                onClick={() => press(key)}
                className={cn(
                  "tabular grid h-10 place-items-center rounded-lg border text-[13px] font-medium transition",
                  key.accent
                    ? "border-transparent bg-gradient-to-r from-accent to-accent-2 text-white hover:opacity-95"
                    : key.action
                      ? "border-line bg-main/[0.06] text-muted hover:text-main"
                      : "border-line bg-main/[0.02] text-main hover:border-line-strong hover:bg-main/[0.06]",
                )}
                aria-label={key.label}
              >
                {key.action === "back" ? <Delete className="size-4" /> : key.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.history}</p>
              {history.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[10px] text-soft transition hover:text-main"
                >
                  <RotateCcw className="size-3" />
                  {L.clear}
                </button>
              ) : null}
            </div>
            {history.length === 0 ? (
              <p className="mt-3 text-[11.5px] text-soft">{L.empty}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {history.map((item, index) => (
                  <li key={`${item.expr}-${index}`}>
                    <button
                      type="button"
                      onClick={() => setExpression(item.expr)}
                      className="w-full rounded-lg border border-line bg-main/[0.02] px-2.5 py-1.5 text-start transition hover:border-line-strong"
                      dir="ltr"
                    >
                      <span className="block truncate font-mono text-[11px] text-soft">{item.expr}</span>
                      <span className="tabular block font-mono text-[12.5px] font-semibold text-main">
                        = {formatNumber(item.value, 10)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="rounded-2xl border border-line bg-panel p-3 text-[10.5px] leading-relaxed text-soft backdrop-blur-xl">
            {L.hint} {t.toolUi.localBadge}
          </p>
        </div>
      </div>
    </ToolShell>
  );
}
