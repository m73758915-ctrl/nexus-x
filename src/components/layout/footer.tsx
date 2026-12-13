"use client";

import { useI18n } from "@/components/providers/i18n-provider";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="mx-auto w-full max-w-[1240px] px-4 pb-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2 border-t border-line pt-5 text-[11px] text-soft sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold tracking-[0.14em] text-muted">NEXUS X</span> · {t.footer.note}
        </p>
        <p className="tabular">{t.footer.madeWith}</p>
      </div>
    </footer>
  );
}
