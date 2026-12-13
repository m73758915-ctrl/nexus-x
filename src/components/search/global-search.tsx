"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Search } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { tools, toolTitle, toolDesc } from "@/lib/tools/registry";
import { sections, sectionLabel } from "@/lib/sections";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils/cn";

interface Hit {
  id: string;
  href: string;
  title: string;
  sub: string;
  kind: "tool" | "section";
  status: "live" | "partial" | "soon";
  icon: React.ComponentType<{ className?: string }>;
}

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const index = useMemo<Hit[]>(() => {
    const toolHits: Hit[] = tools.map((tool) => ({
      id: `tool-${tool.slug}`,
      href: `/tools/${tool.slug}`,
      title: toolTitle(tool, lang),
      sub: toolDesc(tool, lang),
      kind: "tool",
      status: "live",
      icon: tool.icon,
    }));
    const sectionHits: Hit[] = sections.map((section) => ({
      id: `section-${section.key}`,
      href: section.href,
      title: sectionLabel(section, lang),
      sub: lang === "ar" ? section.tagAr : section.tagEn,
      kind: "section",
      status: section.status,
      icon: section.icon,
    }));
    return [...toolHits, ...sectionHits];
  }, [lang]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return index.slice(0, 7);
    const scored = index
      .map((hit) => {
        const haystack = [
          hit.title,
          hit.sub,
          ...(hit.kind === "tool"
            ? (tools.find((tool) => `tool-${tool.slug}` === hit.id)?.keywords ?? [])
            : (() => {
                const section = sections.find((item) => `section-${item.key}` === hit.id);
                return section
                  ? [section.nameAr, section.nameEn, section.tagAr, section.tagEn, ...section.featuresAr, ...section.featuresEn]
                  : [];
              })()),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return null;
        const startsWith = hit.title.toLowerCase().startsWith(q);
        return { hit, score: (startsWith ? 2 : 1) + (hit.kind === "tool" ? 0.5 : 0) };
      })
      .filter((entry): entry is { hit: Hit; score: number } => entry !== null)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 8).map((entry) => entry.hit);
  }, [index, query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setCursor(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setCursor((c) => (results.length ? (c + 1) % results.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setCursor((c) => (results.length ? (c - 1 + results.length) % results.length : 0));
      } else if (event.key === "Enter") {
        const hit = results[cursor];
        if (hit) {
          event.preventDefault();
          router.push(hit.href);
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, cursor, router, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--nx-bg)_72%,transparent)] backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.search.title}
            className="glass-strong relative w-full max-w-xl overflow-hidden rounded-2xl shadow-[0_40px_120px_-50px_rgba(0,0,0,0.7)]"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-soft" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.search.placeholder}
                className="h-14 w-full bg-transparent text-sm text-main outline-none placeholder:text-soft"
                aria-label={t.search.title}
              />
              <kbd className="hidden shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[10px] text-soft sm:block">
                Esc
              </kbd>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted">{t.search.empty}</p>
              ) : (
                results.map((hit, position) => {
                  const Icon = hit.icon;
                  const active = position === cursor;
                  return (
                    <button
                      key={hit.id}
                      type="button"
                      onMouseEnter={() => setCursor(position)}
                      onClick={() => {
                        router.push(hit.href);
                        onClose();
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition",
                        active ? "bg-main/[0.06]" : "hover:bg-main/[0.04]",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-main/[0.03]",
                          active ? "text-accent" : "text-muted",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-main">{hit.title}</span>
                        <span className="block truncate text-xs text-soft">{hit.sub}</span>
                      </span>
                      {active ? (
                        <CornerDownLeft className="size-3.5 shrink-0 text-soft" />
                      ) : (
                        <StatusPill status={hit.status} short className="shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-line px-4 py-2 text-[11px] text-soft">{t.search.hint}</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
