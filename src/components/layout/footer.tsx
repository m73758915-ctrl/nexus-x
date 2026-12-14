"use client";

import { useI18n } from "@/components/providers/i18n-provider";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="mx-auto w-full max-w-[1240px] px-4 pb-9 sm:px-6 lg:px-8">
      <div className="relative flex flex-col gap-2 border-t border-line pt-5 text-[11px] text-soft sm:flex-row sm:items-center sm:justify-between">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 mx-auto h-px w-24 bg-gradient-to-r from-transparent via-gold to-transparent"
        />
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="font-semibold tracking-[0.16em] text-muted">NEXUS X</span>
          <span className="text-[9.5px] font-medium uppercase tracking-[0.24em] text-gold/90">One Universe</span>
          <span className="text-soft">·</span>
          <span className="text-soft">{t.footer.note}</span>
        </p>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line px-2.5 py-1">
          <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-[0.12em] text-soft">{t.footer.builtBy}</span>
          <span className="text-[10.5px] font-semibold tracking-[0.1em] text-muted">MS12Broo</span>
        </span>
        <p className="tabular">{t.footer.madeWith}</p>
      </div>

      <p dir="ltr" className="mt-3 text-center text-[10.5px] leading-relaxed text-soft">
        Designed &amp; developed by{" "}
        <span className="font-medium text-muted">Mohammed Saeed Shehadeh (Broo)</span>
      </p>
    </footer>
  );
}
