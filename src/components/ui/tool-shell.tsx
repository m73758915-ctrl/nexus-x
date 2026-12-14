"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { toolBySlug, tools, toolTitle, toolDesc, groupLabels } from "@/lib/tools/registry";

export function ToolShell({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { t, lang } = useI18n();
  const tool = toolBySlug(slug);
  if (!tool) return null;

  const Icon = tool.icon;
  // Same group first: "more from" should mean the neighbours of the tool you
  // are using, not three tools from the top of the registry.
  const related = [
    ...tools.filter((item) => item.group === tool.group && item.slug !== slug),
    ...tools.filter((item) => item.group !== tool.group),
  ].slice(0, 3);
  const back = lang === "ar" ? "→" : "←";

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1.5 text-[11.5px] text-soft transition hover:text-main"
      >
        <span aria-hidden="true">{back}</span>
        {t.toolUi.allTools}
      </Link>

      <header className="mt-3 flex flex-wrap items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-gradient-to-br from-accent/20 to-accent-2/15 text-accent">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-main sm:text-2xl">
            {toolTitle(tool, lang)}
          </h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{toolDesc(tool, lang)}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/30 bg-ok/10 px-2.5 py-1 text-[10.5px] font-medium text-ok">
          <ShieldCheck className="size-3.5" />
          {t.toolUi.localBadge}
        </span>
      </header>

      <div className="mt-5">{children}</div>

      <section className="mt-10 border-t border-line pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-soft">
          {t.toolUi.relatedTitle(lang === "ar" ? groupLabels[tool.group].ar : groupLabels[tool.group].en)}
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {related.map((item) => {
            const RelatedIcon = item.icon;
            return (
              <Link
                key={item.slug}
                href={`/tools/${item.slug}`}
                className="flex items-center gap-2.5 rounded-xl border border-line bg-panel p-3 text-[12px] text-muted transition hover:border-line-strong hover:text-main"
              >
                <RelatedIcon className="size-4 shrink-0 text-accent" />
                <span className="truncate">{toolTitle(item, lang)}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
