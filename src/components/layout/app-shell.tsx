"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SidebarContent } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Footer } from "@/components/layout/footer";
import { GlobalSearch } from "@/components/search/global-search";
import { SignInDialog } from "@/components/layout/sign-in-dialog";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils/cn";

const COLLAPSE_KEY = "nexus-sidebar-collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { dir } = useI18n();
  const offscreen = dir === "rtl" ? "100%" : "-100%";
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
    <div className="nx-aurora min-h-dvh">
      <div className="nx-watermark" aria-hidden="true" />
      {/* desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-40 hidden border-e border-line bg-[color-mix(in_srgb,var(--nx-bg)_82%,transparent)] backdrop-blur-xl transition-[width] duration-300 lg:block",
          collapsed ? "w-[84px]" : "w-[272px]",
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          onSignIn={() => setSignInOpen(true)}
        />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              className="fixed inset-y-0 start-0 z-50 w-[280px] border-e border-line bg-elevated lg:hidden"
              initial={{ x: offscreen }}
              animate={{ x: 0 }}
              exit={{ x: offscreen }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
            >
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
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-300",
          collapsed ? "lg:ps-[84px]" : "lg:ps-[272px]",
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

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SignInDialog open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}
