"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Reveal } from "@/components/ui/reveal";

export function CtaBand() {
  const { t, lang } = useI18n();
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-10 sm:px-6 lg:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-accent/[0.14] via-panel to-accent-2/[0.12] p-6 text-center backdrop-blur-xl sm:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-24 mx-auto h-48 w-2/3 rounded-full blur-3xl"
            style={{ background: "radial-gradient(closest-side, var(--nx-glow), transparent)" }}
          />
          <h2 className="relative text-balance text-xl font-semibold text-main sm:text-2xl">
            {t.home.ctaTitle}
          </h2>
          <p className="relative mx-auto mt-2 max-w-md text-pretty text-[13px] leading-relaxed text-muted">
            {t.home.ctaBody}
          </p>
          <Link
            href="/tools"
            className="nx-btn-glow relative mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            {t.home.ctaButton}
            <Arrow className="size-4" />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
