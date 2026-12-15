"use client";

import { useCallback, useEffect, useState } from "react";
import { SidebarContent } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Footer } from "@/components/layout/footer";
import { Background } from "@/components/layout/background";
import { GlobalSearch } from "@/components/search/global-search";
import { SignInDialog } from "@/components/layout/sign-in-dialog";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils/cn";
import { ActionNote } from "@/components/ui/action-note";
import { playClick } from "@/lib/audio/click";

const COLLAPSE_KEY = "nexus-sidebar-collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { dir } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // One delegated listener: a real interaction gets a tick, nothing else does.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!event.isTrusted) return;
      const target = event.target as Element | null;
      if (target?.closest("[data-nx-sound-toggle]")) return;
      if (target?.closest("button, a, [role=tab], input[type=checkbox], summary")) playClick();
    };
    document.addEventListener("click", onClick, { passive: true });
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh">
      <Background />
      <div className="nx-watermark" aria-hidden="true" />

      {/* desktop sidebar: opaque enough to stay legible over the drifting
          background without a blur pass on every scroll frame */}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-40 hidden border-e border-line bg-[color-mix(in_srgb,var(--nx-bg)_88%,transparent)] lg:block",
          collapsed ? "w-[76px]" : "w-[248px]",
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          onSignIn={() => setSignInOpen(true)}
        />
      </aside>

      {/* mobile drawer */}
      {mobileOpen ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/45 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="nx-enter fixed inset-y-0 start-0 z-50 w-[280px] border-e border-line bg-base lg:hidden">
            <SidebarContent
              collapsed={false}
              onNavigate={() => setMobileOpen(false)}
              onSignIn={() => {
                setMobileOpen(false);
                setSignInOpen(true);
              }}
              showClose
              onClose={() => setMobileOpen(false)}
            />
          </aside>
        </>
      ) : null}

      <div
        className={cn(
          "flex min-h-dvh flex-col",
          collapsed ? "lg:ps-[76px]" : "lg:ps-[248px]",
        )}
      >
        <Topbar
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMenu={() => setMobileOpen(true)}
          onSignIn={() => setSignInOpen(true)}
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>

      <ActionNote />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SignInDialog open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}
