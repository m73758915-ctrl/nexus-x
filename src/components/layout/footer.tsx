"use client";

import { useI18n } from "@/components/providers/i18n-provider";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="mx-auto w-full max-w-[1240px] px-4 pb-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2.5 border-t border-line pt-5 text-[11px] text-soft sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0">
          <span className="font-semibold tracking-[0.14em] text-muted">NEXUS X</span> · {t.footer.note}
        </p>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-main/[0.03] px-2.5 py-1">
          <span className="size-1.5 rounded-full bg-gradient-to-r from-accent-3 to-accent-2" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-[0.12em] text-soft">{t.footer.builtBy}</span>
          <span className="text-[10.5px] font-semibold tracking-[0.1em] text-muted">MS12Broo</span>
        </span>
        <p className="tabular">{t.footer.madeWith}</p>
      </div>

      <p
        dir="ltr"
        className="mt-3.5 text-center text-[10.5px] leading-relaxed tracking-[0.02em] text-soft"
      >
        Designed &amp; developed by{" "}
        <span className="font-medium text-muted">Mohammed Saeed Shehadeh (Broo)</span>
      </p>
    </footer>
  );
}
