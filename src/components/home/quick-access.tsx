"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { recordToolOpen } from "@/lib/tools/usage";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { quickAccessTools, toolTitle, toolDesc } from "@/lib/tools/registry";

export function QuickAccess() {
  const { t, lang } = useI18n();

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading eyebrow={t.home.quickSub} title={t.home.quickTitle} />
        <Link prefetch={false}
          href="/tools"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent transition hover:text-accent-2"
        >
          {t.home.quickAll}
          <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
        </Link>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {quickAccessTools.map((tool, index) => {
          const Icon = tool.icon;
          return (
            <Reveal key={tool.slug} delay={Math.min(index * 3, 18)}>
              <Link prefetch={false}
                href={`/tools/${tool.slug}`}
                onClick={() => recordToolOpen(tool.slug)}
                className="group flex h-full items-start gap-2.5 rounded-xl border border-line bg-panel p-3 transition-colors hover:border-line-strong hover:bg-main/[0.03]"
              >
                <span className="mt-px grid size-8 shrink-0 place-items-center rounded-lg border border-line text-accent">
                  <Icon className="size-[15px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="nx-sm block font-medium text-main">{toolTitle(tool, lang)}</span>
                  <span className="nx-xs mt-0.5 block leading-relaxed text-soft">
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
