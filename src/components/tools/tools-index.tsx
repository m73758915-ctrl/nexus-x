"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { recordToolOpen } from "@/lib/tools/usage";
import { Reveal } from "@/components/ui/reveal";
import { tools, groupLabels, toolTitle, toolDesc, type ToolGroup } from "@/lib/tools/registry";
import { cn } from "@/lib/utils/cn";

const groupOrder: ToolGroup[] = ["text", "dev", "math", "security"];

export function ToolsIndex() {
  const { t, lang, formatNumber } = useI18n();
  // Every group starts closed: only the four list names show until one is
  // tapped. Opening one never closes another.
  const [openGroups, setOpenGroups] = useState<ToolGroup[]>([]);
  const isOpen = (group: ToolGroup) => openGroups.includes(group);
  const toggle = (group: ToolGroup) =>
    setOpenGroups((current) =>
      current.includes(group) ? current.filter((item) => item !== group) : [...current, group],
    );

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-7 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
        <div>
          <h1 className="nx-h1 mt-1.5">{t.toolsPage.title}</h1>
          <p className="nx-sm mt-1.5 max-w-xl text-muted">{t.toolsPage.sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="nx-chip border-ok/30 bg-ok/10 text-ok">
            <span className="size-1.5 rounded-full bg-ok" />
            {t.toolsPage.count(tools.length)}
          </span>
          <span className="nx-chip">
            <ShieldCheck className="size-3.5 text-accent" strokeWidth={1.75} />
            {t.toolsPage.privacy}
          </span>
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-7">
        {groupOrder.map((group) => {
          const items = tools.filter((tool) => tool.group === group);
          if (items.length === 0) return null;
          return (
            <section key={group}>
              <h2>
                <button
                  type="button"
                  onClick={() => toggle(group)}
                  aria-expanded={isOpen(group)}
                  aria-controls={`tools-group-${group}`}
                  className="group flex w-full items-center gap-2.5 rounded-lg py-1.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45"
                >
                  <span className="text-[15px] font-bold text-main transition-colors group-hover:text-accent">
                    {lang === "ar" ? groupLabels[group].ar : groupLabels[group].en}
                  </span>
                  <span className="tabular text-[12px] text-soft">{formatNumber(items.length)}</span>
                  <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0 text-soft transition-transform duration-200",
                      isOpen(group) && "rotate-180",
                    )}
                  />
                </button>
              </h2>

              <div
                id={`tools-group-${group}`}
                className={cn(
                  "mt-2.5 gap-2 sm:grid-cols-2 lg:grid-cols-3",
                  isOpen(group) ? "grid" : "hidden",
                )}
              >
                {items.map((tool, index) => {
                  const Icon = tool.icon;
                  return (
                    <Reveal key={tool.slug} delay={Math.min(index * 2, 12)}>
                      <Link prefetch={false}
                        href={`/tools/${tool.slug}`}
                        onClick={() => recordToolOpen(tool.slug)}
                        className="group flex h-full flex-col rounded-xl border border-line bg-panel p-3.5 transition-colors hover:border-line-strong hover:bg-main/[0.03]"
                      >
                        <div className="flex items-start justify-between">
                          <span className="grid size-9 place-items-center rounded-lg border border-line text-accent">
                            <Icon className="size-[17px]" strokeWidth={1.75} />
                          </span>
                          <ArrowUpRight className="size-4 text-soft transition group-hover:text-accent rtl:-scale-x-100" />
                        </div>
                        <p className="nx-sm mt-2.5 font-semibold text-main">{toolTitle(tool, lang)}</p>
                        <p className="nx-xs mt-1 leading-relaxed text-soft">{toolDesc(tool, lang)}</p>
                        <p className="nx-xs mt-auto pt-2.5 font-medium text-accent">{t.toolsPage.open}</p>
                      </Link>
                    </Reveal>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
