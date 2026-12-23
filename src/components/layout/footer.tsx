"use client";

import { useI18n } from "@/components/providers/i18n-provider";

/**
 * The footer carries the name and who built the site. The credit is authorship,
 * not small print: it is set a step larger than the rest of the footer, with his
 * name given the weight. It stays in English in both languages.
 */
const CREDIT = { credit: "Designed & developed by", name: "Mohammed Saeed Shehadeh (Broo)" };

export function Footer() {
  const { t } = useI18n();
  const L = CREDIT;

  return (
    <footer className="w-full bg-[var(--nx-footer)]">
      {/* The room at the bottom is the floating برو button's: he stands there on
          every page, and the credit line must never sit under him. */}
      <div className="mx-auto w-full max-w-[1240px] px-4 pb-[7.75rem] sm:px-6 sm:pb-[9.5rem] lg:px-8">
      <div className="relative flex flex-col gap-2 border-t border-line pt-5 text-[12px] text-soft sm:flex-row sm:items-center sm:justify-between">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 mx-auto h-px w-24 bg-gradient-to-r from-transparent via-gold to-transparent"
        />
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <span className="nx-brand-ar">أُفُق</span>
          <span className="nx-brand-en">OFOQ</span>
          <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-gold/90">
            Beyond Every Limit
          </span>
        </p>
        <p className="text-[11px] text-soft">{t.footer.madeWith}</p>
      </div>

      <p className="mt-4 text-center text-[13px] leading-relaxed text-muted">
        {L.credit}{" "}
        <span className="text-[14px] font-semibold text-main">{L.name}</span>
      </p>
      </div>
    </footer>
  );
}
