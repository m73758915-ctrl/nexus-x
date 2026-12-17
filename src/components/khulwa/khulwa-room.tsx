"use client";

import { useEffect, useState } from "react";
import { BookOpen, Timer } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { khulwaText } from "@/lib/khulwa/khulwa";
import { SessionPanel } from "@/components/khulwa/session-panel";
import { LibraryPanel } from "@/components/khulwa/library-panel";
import { cn } from "@/lib/utils/cn";

/**
 * الخلوة — the room itself.
 *
 * Two places, one page: the session and the library. Switching is a local state
 * change with the site's own 220ms rise, so nothing reloads, the timer keeps
 * running, and a phone does not jump back to the top of the page. The tab is
 * mirrored in the query string so a link can land on the library.
 */

type Tab = "session" | "library";

export function KhulwaRoom() {
  const { lang, dir } = useI18n();
  const L = khulwaText[lang];
  const [tab, setTab] = useState<Tab>("session");

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (wanted === "library" || wanted === "session") setTab(wanted);
  }, []);

  const open = (next: Tab) => {
    setTab(next);
    try {
      const url = new URL(window.location.href);
      if (next === "session") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url);
    } catch {
      /* the tab still switches */
    }
  };

  const tabs: { key: Tab; label: string; icon: typeof Timer }[] = [
    { key: "session", label: L.tabs.session, icon: Timer },
    { key: "library", label: L.tabs.library, icon: BookOpen },
  ];

  return (
    <div className="flex flex-col gap-3">
      <header className="border-b border-line pb-3.5">
        <h1 className="nx-h1">{L.title}</h1>
        <p className="nx-sm mt-1 max-w-prose text-muted">{L.sub}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label={L.title}
          className="relative inline-grid grid-cols-2 gap-1 rounded-xl border border-line bg-main/[0.03] p-1"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 w-[calc(50%-0.25rem)] rounded-lg bg-accent/[0.12] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateX(${(tab === "library" ? 1 : 0) * (dir === "rtl" ? -100 : 100)}%)`,
              insetInlineStart: "0.25rem",
            }}
          />
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls={`khulwa-panel-${key}`}
              id={`khulwa-tab-${key}`}
              onClick={() => open(key)}
              className={cn(
                "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
                tab === key ? "text-accent" : "text-muted hover:text-main",
              )}
            >
              <Icon className="size-4" strokeWidth={1.8} />
              {label}
            </button>
          ))}
        </div>
        <p className="nx-xs text-soft">{L.tabHint}</p>
      </div>

      <div
        key={tab}
        id={`khulwa-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`khulwa-tab-${tab}`}
        className="nx-enter"
      >
        {tab === "session" ? <SessionPanel onOpenLibrary={() => open("library")} /> : <LibraryPanel />}
      </div>
    </div>
  );
}
