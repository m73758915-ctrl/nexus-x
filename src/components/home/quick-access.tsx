"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { quickAccessTools, toolTitle, toolDesc } from "@/lib/tools/registry";

export function QuickAccess() {
  const { t, lang } = useI18n();

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading eyebrow={t.home.quickSub} title={t.home.quickTitle} />
        <Link
          href="/tools"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent transition hover:opacity-80"
        >
          {t.home.quickAll}
          <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {quickAccessTools.map((tool, index) => {
          const Icon = tool.icon;
          return (
            <Reveal key={tool.slug} delay={Math.min(index * 0.03, 0.18)}>
              <Link
                href={`/tools/${tool.slug}`}
                className="group flex h-full items-start gap-3 rounded-2xl border border-line bg-panel p-3.5 backdrop-blur-xl transition duration-300 hover:border-line-strong hover:bg-main/[0.04]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-gradient-to-br from-accent/16 to-accent-2/12 text-accent transition group-hover:from-accent/25 group-hover:to-accent-2/20">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-main">{toolTitle(tool, lang)}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-soft">
                    {toolDesc(tool, lang)}
                  </span>
                </span>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
