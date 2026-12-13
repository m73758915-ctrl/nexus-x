"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

export function NotFoundView() {
  const { t } = useI18n();

  return (
    <div className="mx-auto grid min-h-[60vh] w-full max-w-md place-items-center px-4 text-center">
      <div>
        <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-line bg-panel text-accent">
          <Compass className="size-5" />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-main">{t.notFound.title}</h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{t.notFound.body}</p>
        <Link
          href="/"
          className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-accent to-accent-2 px-4 py-2.5 text-sm font-semibold text-white"
        >
          {t.notFound.back}
        </Link>
      </div>
    </div>
  );
}
