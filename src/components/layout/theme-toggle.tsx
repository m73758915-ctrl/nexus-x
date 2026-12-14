"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils/cn";

export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const isDark = theme === "dark";
  const label = isDark ? t.topbar.light : t.topbar.dark;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`${t.topbar.theme}: ${label}`}
      title={`${t.topbar.theme}: ${label}`}
      className={cn(
        "group relative inline-flex items-center gap-2 rounded-xl border border-line bg-main/[0.03] p-2 text-muted transition hover:border-line-strong hover:text-main",
        withLabel && "px-3",
        className,
      )}
    >
      <span className="relative grid size-4 place-items-center">
          <span
            key={theme}
            className="absolute grid place-items-center"
          >
            {isDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </span>
      </span>
      {withLabel ? <span className="text-xs font-medium">{label}</span> : null}
    </button>
  );
}
