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
import { LogoMark } from "@/components/layout/logo";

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
}: {
  onOpenSearch: () => void;
  onOpenMenu: () => void;
}) {
  const { t, lang } = useI18n();
  const title = usePageTitle();

  return (
    <header className="nx-safe-top sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--nx-bg)_92%,transparent)]">
      <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={t.nav.menu}
          className="nx-ghost rounded-lg p-2 lg:hidden"
        >
          <Menu className="size-4" />
        </button>

        {/* On a phone the drawer is closed, so the header carries the name. */}
        <Link
          prefetch={false}
          href="/"
          aria-label="أُفُق — OFOQ"
          className="flex shrink-0 items-center gap-2 lg:hidden"
        >
          <LogoMark className="size-6" />
          <span className="nx-brand-ar nx-brand-ar--header">أُفُق</span>
        </Link>

        <p className="hidden shrink-0 text-[13px] font-medium text-muted lg:block">{title}</p>

        <button
          type="button"
          onClick={onOpenSearch}
          className="nx-ghost group flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-lg text-start text-xs text-soft sm:w-auto sm:min-w-0 sm:flex-1 sm:justify-start sm:px-2.5 sm:max-w-sm"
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
          {/* On a phone the brand takes this slot: the hero already carries the
              same call to action, and the drawer carries the sections. */}
          <Link prefetch={false}
            href="/tools"
            className="nx-primary hidden rounded-lg px-3 py-2 text-xs font-semibold sm:inline-block"
          >
            {t.topbar.start}
          </Link>
        </div>
      </div>
    </header>
  );
}
