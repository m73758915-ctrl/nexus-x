"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SidebarContent } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Footer } from "@/components/layout/footer";
import { Background } from "@/components/layout/background";
import { GlobalSearch } from "@/components/search/global-search";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils/cn";
import { ActionNote } from "@/components/ui/action-note";
import { ensureContext, playClick } from "@/lib/audio/click";
import { startAmbient, stopAmbient } from "@/lib/audio/ambient";

const COLLAPSE_KEY = "nexus-sidebar-collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { dir } = useI18n();
  const pathname = usePathname();
  const audioUnlocked = useRef(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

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
      if (target?.closest("button, a, [role=tab], input[type=checkbox], summary")) playClick();
    };
    document.addEventListener("click", onClick, { passive: true });
    return () => document.removeEventListener("click", onClick);
  }, []);

  /**
   * The first real interaction anywhere is what opens the audio device; the
   * browser will not let a page make a sound before one. On the landing page
   * that same gesture fades the room tone in, and it never fires on load or on
   * scroll, so nothing plays until someone actually touches the page.
   */
  useEffect(() => {
    const unlock = () => {
      if (audioUnlocked.current) return;
      audioUnlocked.current = true;
      ensureContext();
      if (window.location.pathname === "/") startAmbient();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // the bed belongs to the landing page, and it stops when the tab is hidden
  useEffect(() => {
    if (pathname !== "/") {
      stopAmbient();
      return;
    }
    if (audioUnlocked.current) startAmbient();
  }, [pathname]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopAmbient();
      else if (audioUnlocked.current && window.location.pathname === "/") startAmbient();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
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
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>

      <ActionNote />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
