"use client";

import { cn } from "@/lib/utils/cn";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] font-medium text-muted">{label}</span>
        {hint ? <span className="text-[10.5px] text-soft">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 text-[12px] text-muted">
      <span
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full border transition",
          checked ? "border-accent/40 bg-accent/25" : "border-line bg-main/[0.06]",
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
        <span
          className={cn(
            "pointer-events-none absolute top-0.5 size-3.5 rounded-full transition-all",
            checked ? "start-[18px] bg-accent" : "start-0.5 bg-soft",
          )}
        />
      </span>
      {label}
    </label>
  );
}

export function StatTile({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-line bg-main/[0.02] px-3 py-2.5">
      <p className="text-[10.5px] text-soft">{label}</p>
      <p className={cn("tabular mt-0.5 text-lg font-semibold", accent ? "text-accent" : "text-main")}>
        {value}
      </p>
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("inline-flex flex-wrap gap-1 rounded-xl border border-line bg-main/[0.03] p-1", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium transition",
            value === option.value
              ? "bg-gradient-to-r from-accent/25 to-accent-2/20 text-main shadow-[0_6px_18px_-12px_var(--nx-glow)]"
              : "text-muted hover:text-main",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] leading-relaxed text-danger">
      {children}
    </p>
  );
}

export function ResultBox({
  children,
  className,
  mono = true,
}: {
  children: React.ReactNode;
  className?: string;
  mono?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-h-[9rem] whitespace-pre-wrap break-words rounded-xl border border-line bg-main/[0.02] p-3 text-[12.5px] leading-relaxed text-main",
        mono && "font-mono text-[12px]",
        className,
      )}
    >
      {children}
    </div>
  );
}
