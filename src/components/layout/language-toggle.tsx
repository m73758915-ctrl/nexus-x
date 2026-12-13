"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils/cn";

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, toggleLang, t } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={`${t.topbar.language}: ${lang === "ar" ? "English" : "العربية"}`}
      title={`${t.topbar.language}: ${lang === "ar" ? "English" : "العربية"}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border border-line bg-main/[0.03] px-2.5 py-2 text-xs font-semibold text-muted transition hover:border-line-strong hover:text-main",
        className,
      )}
    >
      <Languages className="size-4" />
      <span className="tabular">{lang === "ar" ? "EN" : "ع"}</span>
    </button>
  );
}
