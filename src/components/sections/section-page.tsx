"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Construction, Hammer } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/ui/status-pill";
import { sectionByKey, sectionLabel, type SectionKey } from "@/lib/sections";
import { tools, toolTitle } from "@/lib/tools/registry";

export function SectionPage({ sectionKey }: { sectionKey: SectionKey }) {
  const { t, lang } = useI18n();
  const section = sectionByKey(sectionKey);
  const Icon = section.icon;
  const Back = lang === "ar" ? "→" : "←";
  const Forward = lang === "ar" ? ArrowLeft : ArrowRight;

  const liveTools =
    sectionKey === "dev"
      ? tools.filter((tool) => tool.group === "dev")
      : sectionKey === "shield"
        ? tools.filter((tool) => tool.group === "security")
        : [];

  const features = lang === "ar" ? section.featuresAr : section.featuresEn;

  const statusLine =
    section.status === "live"
      ? t.sectionPage.statusLive
      : section.status === "partial"
        ? t.sectionPage.statusPartial
        : t.sectionPage.statusSoon;

  return (
    <div className="mx-auto w-full max-w-[1000px] px-4 py-8 sm:px-6 lg:px-8">
      <Link href="/" className="inline-flex items-center gap-1.5 text-[11.5px] text-soft transition hover:text-main">
        <span aria-hidden="true">{Back}</span>
        {t.sectionPage.back}
      </Link>

      <header className="mt-4 flex flex-wrap items-start gap-4">
        <span
          className={`grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${section.accent} text-white shadow-[0_16px_40px_-22px_var(--nx-glow)]`}
        >
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-main">
              {sectionLabel(section, lang)}
            </h1>
            <StatusPill status={section.status} />
          </div>
          <p className="mt-1 text-[13px] text-muted">{lang === "ar" ? section.tagAr : section.tagEn}</p>
          <p className="mt-2 text-[12.5px] text-soft">{statusLine}</p>
        </div>
        <span className="tabular rounded-full border border-line px-3 py-1 text-[10.5px] text-soft">
          {t.sectionPage.phase} {lang === "ar" ? section.phaseAr : section.phaseEn}
        </span>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Hammer className="size-4 text-accent" />
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">
              {t.sectionPage.plannedTitle}
            </h2>
          </div>
          <ol className="mt-3 flex flex-col gap-2.5">
            {features.map((feature, index) => (
              <li key={feature} className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-muted">
                <span className="tabular mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-line bg-main/[0.03] text-[10px] text-soft">
                  {index + 1}
                </span>
                {feature}
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-start gap-1.5 border-t border-line pt-3 text-[10.5px] leading-relaxed text-soft">
            <Construction className="mt-0.5 size-3.5 shrink-0" />
            {t.sectionPage.soonNote}
          </p>
        </section>

        <div className="flex flex-col gap-4">
          {liveTools.length > 0 ? (
            <section className="rounded-2xl border border-ok/25 bg-ok/[0.06] p-4">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ok">
                {t.sectionPage.liveNowTitle}
              </h2>
              <ul className="mt-3 flex flex-col gap-2">
                {liveTools.map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      href={`/tools/${tool.slug}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-[12px] text-main transition hover:border-line-strong"
                    >
                      <span className="truncate">{toolTitle(tool, lang)}</span>
                      <Forward className="size-3.5 shrink-0 text-accent" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="rounded-2xl border border-line bg-panel p-4 text-[11.5px] leading-relaxed text-soft backdrop-blur-xl">
            {t.sectionPage.notify}
          </section>
        </div>
      </div>
    </div>
  );
}
