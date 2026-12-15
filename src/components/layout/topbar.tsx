"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { sections, sectionLabel } from "@/lib/sections";
import { toolBySlug, toolTitle } from "@/lib/tools/registry";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { SettingsMenu } from "@/components/layout/settings-menu";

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
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--nx-bg)_92%,transparent)]">
      <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={t.nav.menu}
          className="nx-ghost rounded-lg p-2 lg:hidden"
        >
          <Menu className="size-4" />
        </button>

        <p className="hidden shrink-0 text-[13px] font-medium text-muted lg:block">{title}</p>

        <button
          type="button"
          onClick={onOpenSearch}
          className="nx-ghost group flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-start text-xs text-soft sm:max-w-sm"
          aria-label={t.topbar.search}
        >
          <Search className="size-3.5 shrink-0" strokeWidth={1.75} />
          <span className="hidden truncate sm:block">{t.topbar.search}</span>
          <kbd className="ms-auto hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[12px] text-soft md:block">
            Ctrl K
          </kbd>
        </button>

        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          <LanguageToggle />
          <ThemeToggle />
          <SettingsMenu />
          <button
            type="button"
            onClick={onSignIn}
            className="nx-ghost hidden rounded-lg px-2.5 py-2 text-xs font-medium sm:block"
          >
            {t.topbar.accountsSoon}
          </button>
          <Link prefetch={false}
            href="/tools"
            className="nx-primary rounded-lg px-3 py-2 text-xs font-semibold"
          >
            {t.topbar.start}
          </Link>
        </div>
      </div>
    </header>
  );
}
