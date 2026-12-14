"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Sparkles, UserRound, X } from "lucide-react";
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
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
      <div className={cn("flex items-center gap-2 px-1 pt-1", collapsed && "justify-center")}>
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
        <p className="px-1.5 text-[8.5px] font-semibold uppercase tracking-[0.3em] text-soft/60">MS12Broo</p>
      ) : null}

      <nav aria-label={t.nav.menu} className="flex flex-col gap-0.5">
        {!collapsed ? (
          <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-soft">
            {t.nav.workspace}
          </p>
        ) : (
          <span className="my-1 h-px w-8 self-center bg-line" />
        )}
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
                "group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition",
                collapsed && "justify-center px-0",
                active
                  ? "bg-gradient-to-r from-accent/18 via-accent/10 to-transparent text-main"
                  : "text-muted hover:bg-main/[0.04] hover:text-main",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="nx-nav-active"
                  className="absolute inset-y-1 start-0 w-[2.5px] rounded-full bg-gradient-to-b from-accent-3 to-accent-2"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              ) : null}
              <Icon
                className={cn(
                  "size-[18px] shrink-0 transition",
                  active ? "text-accent" : "text-soft group-hover:text-muted",
                )}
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

      <div className="mt-auto flex flex-col gap-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <ThemeToggle />
            <LanguageToggle />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <ThemeToggle withLabel className="flex-1 justify-center" />
              <LanguageToggle className="justify-center px-3 py-2" />
            </div>

            <div className="rounded-2xl border border-line bg-gradient-to-br from-accent/12 via-transparent to-accent-2/10 p-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-main">
                <Sparkles className="size-3.5 text-accent" />
                {t.home.badge}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-main/[0.08]">
                <div className="h-full w-[10%] rounded-full bg-gradient-to-r from-accent-3 to-accent-2" />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {lang === "ar"
                  ? `${formatNumber(toolCount)} ${arCount(toolCount, counted.toolsLive)} · ${formatNumber(sectionCount)} ${arCount(sectionCount, counted.sectionsReady)} اليوم`
                  : `${formatNumber(toolCount)} ${enCount(toolCount, "tool", "tools")} live · all ${formatNumber(sectionCount)} ${enCount(sectionCount, "section", "sections")} work today`}
              </p>
            </div>

            <button
              type="button"
              onClick={onSignIn}
              className="flex items-center gap-2.5 rounded-xl border border-line bg-main/[0.03] p-2.5 text-start transition hover:border-line-strong"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent/30 to-accent-2/30 text-accent">
                <UserRound className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-main">
                  {t.topbar.accountsSoon}
                </span>
                <span className="block truncate text-[10.5px] text-soft">
                  {lang === "ar" ? "كل ما هنا يعمل بدون حساب" : "Everything here works without one"}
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
            className="hidden items-center justify-center gap-1.5 rounded-lg border border-line py-1.5 text-[11px] text-soft transition hover:text-main lg:flex"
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
