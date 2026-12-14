"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { sections, sectionLabel } from "@/lib/sections";
import { toolBySlug, toolTitle } from "@/lib/tools/registry";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { cn } from "@/lib/utils/cn";

function usePageTitle() {
  const pathname = usePathname();
  const { t, lang } = useI18n();

  if (pathname === "/") return t.nav.home;
  if (pathname === "/tools") return t.toolsPage.title;

  const toolMatch = pathname.match(/^\/tools\/([^/]+)/);
  if (toolMatch) {
    const tool = toolBySlug(toolMatch[1]);
    if (tool) return toolTitle(tool, lang);
  }

  const section = sections.find((item) => item.href !== "/" && pathname.startsWith(item.href));
  if (section) return sectionLabel(section, lang);

  return t.brand.name;
}

export function Topbar({
  onOpenSearch,
  onOpenMenu,
  onSignIn,
}: {
  onOpenSearch: () => void;
  onOpenMenu: () => void;
  onSignIn: () => void;
}) {
  const { t, lang } = useI18n();
  const title = usePageTitle();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--nx-bg)_78%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={t.nav.menu}
          className="rounded-xl border border-line p-2 text-muted transition hover:text-main lg:hidden"
        >
          <Menu className="size-4" />
        </button>

        <p className="hidden shrink-0 text-sm font-medium text-muted lg:block">{title}</p>

        <button
          type="button"
          onClick={onOpenSearch}
          className="group flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-main/[0.03] px-3 text-start text-xs text-soft transition hover:border-line-strong hover:text-muted sm:max-w-md"
          aria-label={t.topbar.search}
        >
          <Search className="size-4 shrink-0" />
          <span className="hidden truncate sm:block">{t.topbar.search}</span>
          <kbd className="ms-auto hidden shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[10px] text-soft md:block">
            {lang === "ar" ? "Ctrl K" : "Ctrl K"}
          </kbd>
        </button>

        <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <LanguageToggle />
          <ThemeToggle />
          <button
            type="button"
            onClick={onSignIn}
            className={cn(
              "hidden rounded-xl border border-line px-3 py-2 text-xs font-semibold text-muted transition hover:border-line-strong hover:text-main sm:block",
            )}
          >
            {t.topbar.accountsSoon}
          </button>
          <Link
            href="/tools"
            className="nx-btn-glow rounded-xl bg-gradient-to-r from-accent to-accent-2 px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
          >
            {t.topbar.start}
          </Link>
        </div>
      </div>
    </header>
  );
}
