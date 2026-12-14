"use client";

import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Reveal } from "@/components/ui/reveal";
import { tools, groupLabels, toolTitle, toolDesc, type ToolGroup } from "@/lib/tools/registry";

const groupOrder: ToolGroup[] = ["text", "dev", "math", "security"];

export function ToolsIndex() {
  const { t, lang, formatNumber } = useI18n();

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">{t.toolsPage.title}</h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">{t.toolsPage.sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/30 bg-ok/10 px-2.5 py-1 text-[11px] font-medium text-ok">
            <span className="size-1.5 rounded-full bg-ok" />
            <span className="tabular">{formatNumber(tools.length)}</span> {t.toolsPage.count(tools.length)}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted">
            <ShieldCheck className="size-3.5 text-accent" />
            {t.toolsPage.privacy}
          </span>
        </div>
      </header>

      <div className="mt-7 flex flex-col gap-8">
        {groupOrder.map((group) => {
          const items = tools.filter((tool) => tool.group === group);
          if (items.length === 0) return null;
          return (
            <section key={group}>
              <div className="flex items-center gap-2">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-soft">
                  {lang === "ar" ? groupLabels[group].ar : groupLabels[group].en}
                </h2>
                <span className="tabular text-[10.5px] text-soft/70">{formatNumber(items.length)}</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((tool, index) => {
                  const Icon = tool.icon;
                  return (
                    <Reveal key={tool.slug} delay={Math.min(index * 0.03, 0.15)}>
                      <Link
                        href={`/tools/${tool.slug}`}
                        className="group flex h-full flex-col rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl transition duration-300 hover:border-line-strong hover:shadow-[0_24px_60px_-44px_var(--nx-glow)]"
                      >
                        <div className="flex items-start justify-between">
                          <span className="grid size-10 place-items-center rounded-xl border border-line bg-gradient-to-br from-accent/18 to-accent-2/12 text-accent">
                            <Icon className="size-[18px]" />
                          </span>
                          <ArrowUpRight className="size-4 text-soft transition group-hover:text-accent rtl:-scale-x-100" />
                        </div>
                        <p className="mt-3 text-[13.5px] font-semibold text-main">{toolTitle(tool, lang)}</p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-soft">{toolDesc(tool, lang)}</p>
                        <p className="mt-auto pt-3 text-[10.5px] font-medium text-accent">{t.toolsPage.open}</p>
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
