"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Radio } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Planet } from "@/components/ui/planet";
import { LiveClock } from "@/components/home/live-clock";
import { toolCount, sectionCount, languageCount } from "@/lib/site/counts";

export function Hero() {
  const { t, lang, formatNumber } = useI18n();
  const reduce = useReducedMotion();
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid w-full max-w-[1240px] items-center gap-8 px-4 pb-6 pt-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:px-8 lg:pb-10 lg:pt-14">
        <div className="min-w-0">
          <motion.span
            {...rise(0)}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-main/[0.04] px-3 py-1.5 text-[11px] font-medium text-muted"
          >
            <Radio className="size-3.5 text-ok" />
            {t.home.badge}
          </motion.span>

          <motion.h1
            {...rise(0.06)}
            className="mt-4 flex flex-wrap items-baseline gap-x-3 text-4xl font-semibold tracking-tight text-main sm:text-5xl lg:text-[3.6rem]"
            dir="ltr"
          >
            <span>NEXUS</span>
            <span className="text-gradient">X</span>
          </motion.h1>

          <motion.p
            {...rise(0.12)}
            className="mt-2 text-[13px] font-medium uppercase tracking-[0.22em] text-accent-2"
            dir="ltr"
          >
            The Universe of Digital Productivity
          </motion.p>

          <motion.p {...rise(0.16)} className="mt-4 max-w-xl text-pretty text-[15px] leading-relaxed text-muted">
            {t.home.lead(toolCount, sectionCount)}
          </motion.p>

          <motion.div {...rise(0.22)} className="mt-6 flex flex-wrap items-center gap-2.5">
            <Link
              href="/tools"
              className="nx-btn-glow inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
            >
              {t.home.ctaPrimary}
              <Arrow className="size-4" />
            </Link>
            <a
              href="#sections"
              className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-muted transition hover:border-line-strong hover:text-main"
            >
              {t.home.ctaSecondary}
            </a>
          </motion.div>

          <motion.dl {...rise(0.28)} className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px]">
            <div className="flex items-center gap-1.5">
              <dt className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
              <dd className="text-muted">
                <span className="tabular font-semibold text-main">{formatNumber(toolCount)}</span> {t.home.liveToolsCount(toolCount)}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="size-1.5 rounded-full bg-accent-2" aria-hidden="true" />
              <dd className="text-muted">
                <span className="tabular font-semibold text-main">{formatNumber(sectionCount)}</span> {t.home.sectionsCount(sectionCount)}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              <dd className="text-muted">
                <span className="tabular font-semibold text-main">{formatNumber(languageCount)}</span> {t.home.languagesCount(languageCount)}
              </dd>
            </div>
          </motion.dl>
        </div>

        <div className="relative mx-auto w-full max-w-[440px] lg:max-w-none">
          <Planet className="mx-auto" />
          <motion.div
            {...rise(0.34)}
            className="glass relative mx-auto -mt-10 w-[220px] rounded-2xl p-3 shadow-[0_30px_80px_-40px_var(--nx-glow)] sm:absolute sm:bottom-2 sm:end-4 sm:mt-0"
          >
            <LiveClock compact />
            <p className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-[10.5px] text-soft">
              <span className="size-1.5 rounded-full bg-ok" />
              {formatNumber(toolCount)} {t.home.readyNow(toolCount)}
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
