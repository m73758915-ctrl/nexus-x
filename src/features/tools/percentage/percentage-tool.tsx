"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { Segmented } from "@/components/ui/controls";
import { formatNumber, percentAdjust, percentChange, percentOf, percentRatio } from "@/lib/tools/math";

type Mode = "of" | "is" | "change" | "increase" | "decrease";

const text = {
  ar: {
    modes: { of: "نسبة من رقم", is: "كم النسبة", change: "التغيّر", increase: "زيادة", decrease: "نقصان" } as Record<Mode, string>,
    percent: "النسبة %",
    value: "الرقم",
    part: "الجزء",
    whole: "الكل",
    from: "من",
    to: "إلى",
    result: "النتيجة",
    formulaOf: (a: string, b: string) => `${a}% من ${b}`,
    formulaIs: (a: string, b: string) => `${a} يمثّل كم % من ${b}؟`,
    formulaChange: (a: string, b: string) => `التغيّر من ${a} إلى ${b}`,
    formulaIncrease: (a: string, b: string) => `${a} + ${b}%`,
    formulaDecrease: (a: string, b: string) => `${a} − ${b}%`,
    zero: "لا يمكن القسمة على صفر.",
    hint: "كل الحساب يجري في متصفحك، والنتيجة تتحدّث أثناء الكتابة.",
  },
  en: {
    modes: { of: "% of a number", is: "What percent", change: "Change", increase: "Increase", decrease: "Decrease" } as Record<Mode, string>,
    percent: "Percent %",
    value: "Number",
    part: "Part",
    whole: "Whole",
    from: "From",
    to: "To",
    result: "Result",
    formulaOf: (a: string, b: string) => `${a}% of ${b}`,
    formulaIs: (a: string, b: string) => `${a} is what percent of ${b}?`,
    formulaChange: (a: string, b: string) => `Change from ${a} to ${b}`,
    formulaIncrease: (a: string, b: string) => `${a} + ${b}%`,
    formulaDecrease: (a: string, b: string) => `${a} − ${b}%`,
    zero: "Cannot divide by zero.",
    hint: "Everything is calculated in your browser, and the result updates as you type.",
  },
};

export function PercentageTool() {
  const { lang } = useI18n();
  const L = text[lang];
  const [mode, setMode] = useState<Mode>("of");
  const [first, setFirst] = useState("20");
  const [second, setSecond] = useState("150");

  const a = Number(first.replace(",", "."));
  const b = Number(second.replace(",", "."));
  const valid = first.trim() !== "" && second.trim() !== "" && Number.isFinite(a) && Number.isFinite(b);

  const computed = useMemo(() => {
    if (!valid) return { value: null as number | null, suffix: "" };
    switch (mode) {
      case "of":
        return { value: percentOf(a, b), suffix: "" };
      case "is":
        return { value: percentRatio(a, b), suffix: "%" };
      case "change":
        return { value: percentChange(a, b), suffix: "%" };
      case "increase":
        return { value: percentAdjust(a, b), suffix: "" };
      case "decrease":
        return { value: percentAdjust(a, -b), suffix: "" };
      default:
        return { value: null, suffix: "" };
    }
  }, [mode, a, b, valid]);

  const labels =
    mode === "of"
      ? { first: L.percent, second: L.value }
      : mode === "is"
        ? { first: L.part, second: L.whole }
        : mode === "change"
          ? { first: L.from, second: L.to }
          : { first: L.value, second: L.percent };

  const formula =
    mode === "of"
      ? L.formulaOf(first, second)
      : mode === "is"
        ? L.formulaIs(first, second)
        : mode === "change"
          ? L.formulaChange(first, second)
          : mode === "increase"
            ? L.formulaIncrease(first, second)
            : L.formulaDecrease(first, second);

  const display =
    computed.value === null ? "—" : `${formatNumber(Math.round(computed.value * 1e6) / 1e6, 6)}${computed.suffix}`;

  return (
    <ToolShell slug="percentage">
      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl sm:p-5">
        <Segmented
          value={mode}
          onChange={setMode}
          options={(Object.keys(L.modes) as Mode[]).map((key) => ({ value: key, label: L.modes[key] }))}
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11.5px] font-medium text-muted">{labels.first}</span>
            <input
              type="number"
              inputMode="decimal"
              value={first}
              onChange={(event) => setFirst(event.target.value)}
              className="nx-input tabular text-base"
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11.5px] font-medium text-muted">{labels.second}</span>
            <input
              type="number"
              inputMode="decimal"
              value={second}
              onChange={(event) => setSecond(event.target.value)}
              className="nx-input tabular text-base"
              dir="ltr"
            />
          </label>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-gradient-to-br from-accent/12 via-transparent to-accent-2/10 p-4">
          <p className="text-[11px] text-soft">{formula}</p>
          <p className="tabular mt-1 text-3xl font-semibold text-main sm:text-4xl" dir="ltr">
            {display}
          </p>
          {computed.value === null && mode !== "of" && valid ? (
            <p className="mt-1 text-[11.5px] text-danger">{L.zero}</p>
          ) : null}
        </div>

        <p className="mt-3 text-[10.5px] text-soft">{L.hint}</p>
      </div>
    </ToolShell>
  );
}
