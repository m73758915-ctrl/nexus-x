"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { CopyButton } from "@/components/ui/copy-button";
import { Segmented } from "@/components/ui/controls";
import { convertUnit, unitCategories, type UnitCategoryId } from "@/lib/tools/units";
import { formatNumber } from "@/lib/tools/math";

const text = {
  ar: {
    value: "القيمة",
    from: "من",
    to: "إلى",
    result: "النتيجة",
    all: "كل الوحدات في هذا التصنيف",
    swap: "تبديل",
    note: "التحويل يستخدم معاملات قياسية، ويُعرض الرقم بأربع خانات عشرية.",
  },
  en: {
    value: "Value",
    from: "From",
    to: "To",
    result: "Result",
    all: "Every unit in this category",
    swap: "Swap",
    note: "Conversions use standard factors, shown to four decimal places.",
  },
};

export function UnitConverterTool() {
  const { lang, formatNumber: fmt } = useI18n();
  const L = text[lang];
  const [categoryId, setCategoryId] = useState<UnitCategoryId>("length");
  const [value, setValue] = useState("1");
  const [fromId, setFromId] = useState("m");
  const [toId, setToId] = useState("ft");

  const category = unitCategories.find((item) => item.id === categoryId) ?? unitCategories[0];

  useEffect(() => {
    const units = category.units;
    setFromId(units[0]?.id ?? "");
    setToId(units[1]?.id ?? units[0]?.id ?? "");
  }, [category]);

  const numeric = Number(value.replace(",", "."));
  const converted = useMemo(
    () => (Number.isFinite(numeric) && fromId && toId ? convertUnit(categoryId, numeric, fromId, toId) : null),
    [categoryId, numeric, fromId, toId],
  );

  const fromUnit = category.units.find((unit) => unit.id === fromId);
  const toUnit = category.units.find((unit) => unit.id === toId);
  /**
   * Four decimals: seven read as noise on a phone, and the last digits were
   * never meaningful for a hand-entered value. A small but real amount (1 mm
   * in kilometres) keeps more digits instead of rounding away to a bare 0.
   */
  const show = (value: number) => {
    const rounded = Math.round(value * 1e4) / 1e4;
    if (rounded === 0 && value !== 0) return formatNumber(Math.round(value * 1e8) / 1e8, 8);
    return formatNumber(rounded, 4);
  };

  const display = converted === null ? "—" : show(converted);

  const swap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  return (
    <ToolShell slug="unit-converter">
      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl sm:p-5">
        <Segmented
          value={categoryId}
          onChange={setCategoryId}
          options={unitCategories.map((item) => ({
            value: item.id,
            label: lang === "ar" ? item.ar : item.en,
          }))}
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <div>
            <label className="mb-1.5 block text-[11.5px] font-medium text-muted" htmlFor="unit-value">
              {L.value}
            </label>
            <input
              id="unit-value"
              type="number"
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="nx-input tabular text-lg"
              dir="ltr"
            />
            <select
              value={fromId}
              onChange={(event) => setFromId(event.target.value)}
              className="nx-input nx-select mt-2 text-[12.5px]"
              aria-label={L.from}
            >
              {category.units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {lang === "ar" ? unit.ar : unit.en} ({unit.symbol})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swap}
            aria-label={L.swap}
            className="mx-auto grid size-10 place-items-center rounded-xl border border-line text-muted transition hover:border-line-strong hover:text-main sm:mb-[2.6rem]"
          >
            <ArrowLeftRight className="size-4" />
          </button>

          <div>
            <p className="mb-1.5 text-[11.5px] font-medium text-muted">{L.result}</p>
            <div className="rounded-xl border border-line bg-gradient-to-br from-accent/12 via-transparent to-accent-2/10 px-3 py-2.5">
              <p className="tabular truncate text-lg font-semibold text-main" dir="ltr">
                {display}
                <span className="ms-1.5 text-[12px] font-normal text-soft">{toUnit?.symbol}</span>
              </p>
            </div>
            <select
              value={toId}
              onChange={(event) => setToId(event.target.value)}
              className="nx-input nx-select mt-2 text-[12.5px]"
              aria-label={L.to}
            >
              {category.units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {lang === "ar" ? unit.ar : unit.en} ({unit.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {converted !== null ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-muted">
            <span className="tabular" dir="ltr">
              {formatNumber(numeric, 4)} {fromUnit?.symbol} = {display} {toUnit?.symbol}
            </span>
            <CopyButton value={`${display} ${toUnit?.symbol ?? ""}`.trim()} className="px-2 py-0.5" />
          </p>
        ) : null}
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.all}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {category.units
            .filter((unit) => unit.id !== fromId)
            .map((unit) => {
              const convertedValue = convertUnit(categoryId, Number.isFinite(numeric) ? numeric : 0, fromId, unit.id);
              return (
                <div
                  key={unit.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-main/[0.02] px-3 py-2"
                >
                  <span className="truncate text-[11.5px] text-muted">
                    {lang === "ar" ? unit.ar : unit.en}
                  </span>
                  <span className="tabular shrink-0 text-[12px] font-semibold text-main" dir="ltr">
                    {convertedValue === null ? "—" : show(convertedValue)}
                    <span className="ms-1 text-[10.5px] font-normal text-soft">{unit.symbol}</span>
                  </span>
                </div>
              );
            })}
        </div>
        <p className="mt-3 text-[10.5px] leading-relaxed text-soft">
          {L.note} {fmt(category.units.length)} {lang === "ar" ? "وحدات" : "units"}
        </p>
      </div>
    </ToolShell>
  );
}
