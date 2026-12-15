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
      <Link prefetch={false}
        href="/tools"
        className="nx-xs inline-flex items-center gap-1.5 text-soft transition hover:text-main"
      >
        <span aria-hidden="true">{lang === "ar" ? "→" : "←"}</span>
        {t.toolUi.allTools}
      </Link>

      <header className="mt-3 flex flex-wrap items-start gap-3 border-b border-line pb-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-accent">
          <Icon className="size-[19px]" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="nx-h1">{toolTitle(tool, lang)}</h1>
          <p className="nx-sm mt-1 leading-relaxed text-muted">{toolDesc(tool, lang)}</p>
        </div>
        <span className="nx-chip border-ok/30 bg-ok/10 text-ok">
          <ShieldCheck className="size-3.5" strokeWidth={1.75} />
          {t.toolUi.localBadge}
        </span>
      </header>

      <div className="mt-5">{children}</div>

      <section className="mt-10 border-t border-line pt-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-soft">
          {t.toolUi.relatedTitle(lang === "ar" ? groupLabels[tool.group].ar : groupLabels[tool.group].en)}
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {related.map((item) => {
            const RelatedIcon = item.icon;
            return (
              <Link prefetch={false}
                key={item.slug}
                href={`/tools/${item.slug}`}
                className="flex items-center gap-2.5 rounded-lg border border-line bg-panel p-2.5 text-[12px] text-muted transition-colors hover:border-line-strong hover:text-main"
              >
                <RelatedIcon className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
                <span className="truncate">{toolTitle(item, lang)}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
