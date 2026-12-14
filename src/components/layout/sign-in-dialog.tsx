"use client";

import { LockKeyhole } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

export function SignInDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();

  return open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center px-4"
        >
          <div
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--nx-bg)_70%,transparent)] backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="nx-signin-title"
            className="glass-strong relative w-full max-w-sm rounded-2xl p-5 shadow-[0_40px_120px_-50px_rgba(0,0,0,0.7)]"
          >
            <span className="grid size-10 place-items-center rounded-xl border border-line bg-accent/10 text-accent">
              <LockKeyhole className="size-5" />
            </span>
            <h2 id="nx-signin-title" className="mt-3 text-base font-semibold text-main">
              {t.signIn.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.signIn.body}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl nx-primary px-4 py-2.5 text-sm font-semibold transition"
            >
              {t.signIn.close}
            </button>
          </div>
        </div>
    ) : null;
}
