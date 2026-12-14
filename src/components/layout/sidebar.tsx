"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, UserRound, X } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { sections, sectionLabel } from "@/lib/sections";
import { toolCount, sectionCount } from "@/lib/site/counts";
import { arCount, counted, enCount } from "@/lib/i18n/plural";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { cn } from "@/lib/utils/cn";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarContent({
  collapsed,
  onToggleCollapsed,
  onNavigate,
  onSignIn,
  showClose,
  onClose,
}: {
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  onSignIn: () => void;
  showClose?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { t, lang, formatNumber } = useI18n();

  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto p-2.5">
      <div className={cn("flex items-center gap-2 px-1.5 pt-1.5", collapsed && "justify-center")}>
        <Link href="/" onClick={onNavigate} aria-label="NEXUS X" className="min-w-0">
          <Logo compact={collapsed} />
        </Link>
        {showClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="ms-auto rounded-lg border border-line p-1.5 text-muted lg:hidden"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {!collapsed ? (
        <p className="nx-label px-2 pt-1 text-[0.6rem] tracking-[0.28em] text-soft/70">MS12Broo</p>
      ) : null}

      <nav aria-label={t.nav.menu} className="mt-1 flex flex-col gap-px">
        {!collapsed ? <p className="nx-label px-2 pb-1.5">{t.nav.workspace}</p> : <span className="my-1.5 h-px w-8 self-center bg-line" />}
        {sections.map((section) => {
          const active = isActive(pathname, section.href);
          const Icon = section.icon;
          return (
            <Link
              key={section.key}
              href={section.href}
              onClick={onNavigate}
              title={collapsed ? sectionLabel(section, lang) : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-colors",
                collapsed && "justify-center px-0",
                active ? "bg-accent/[0.09] text-main" : "text-muted hover:bg-main/[0.04] hover:text-main",
              )}
            >
              {/* the one active marker: a gold hairline on the leading edge */}
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-1.5 start-0 w-[2px] rounded-full bg-gold"
                />
              ) : null}
              <Icon
                className={cn(
                  "size-[17px] shrink-0",
                  active ? "text-accent" : "text-soft group-hover:text-muted",
                )}
                strokeWidth={1.75}
              />
              {collapsed ? null : (
                <>
                  <span className="truncate">{sectionLabel(section, lang)}</span>
                  {section.status !== "live" ? (
                    <span
                      className={cn(
                        "ms-auto size-1.5 shrink-0 rounded-full",
                        section.status === "partial" ? "bg-warn" : "bg-soft/60",
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        {collapsed ? (
          <div className="flex flex-col items-center gap-1.5">
            <ThemeToggle />
            <LanguageToggle />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <ThemeToggle withLabel className="flex-1 justify-center" />
              <LanguageToggle className="justify-center px-2.5 py-2" />
            </div>

            <div className="rounded-xl border border-line bg-main/[0.02] p-3">
              <p className="nx-xs font-medium text-muted">
                {lang === "ar"
                  ? `${formatNumber(toolCount)} ${arCount(toolCount, counted.toolsLive)} · ${formatNumber(sectionCount)} ${arCount(sectionCount, counted.sectionsReady)} اليوم`
                  : `${formatNumber(toolCount)} ${enCount(toolCount, "tool", "tools")} live · all ${formatNumber(sectionCount)} ${enCount(sectionCount, "section", "sections")} work today`}
              </p>
            </div>

            <button
              type="button"
              onClick={onSignIn}
              className="flex items-center gap-2.5 rounded-xl border border-line p-2.5 text-start transition hover:border-line-strong"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-muted">
                <UserRound className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="nx-xs block truncate font-medium text-main">{t.topbar.accountsSoon}</span>
                <span className="nx-xs block truncate text-soft">
                  {lang === "ar" ? "الحساب اختياري، الآن غير موجود" : "Optional, and not built yet"}
                </span>
              </span>
            </button>
          </>
        )}

        {onToggleCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={t.topbar.toggleSidebar}
            className="nx-ghost hidden items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] lg:flex"
          >
            {collapsed ? (
              <ChevronLeft className="size-3.5 rtl:rotate-180" />
            ) : (
              <>
                <ChevronRight className="size-3.5 rtl:rotate-180" />
                <span>{t.topbar.toggleSidebar}</span>
              </>
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}
