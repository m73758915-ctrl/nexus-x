"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LockKeyhole } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

export function SignInDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--nx-bg)_70%,transparent)] backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="nx-signin-title"
            className="glass-strong relative w-full max-w-sm rounded-2xl p-5 shadow-[0_40px_120px_-50px_rgba(0,0,0,0.7)]"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="grid size-10 place-items-center rounded-xl border border-line bg-accent/10 text-accent">
              <LockKeyhole className="size-5" />
            </span>
            <h2 id="nx-signin-title" className="mt-3 text-base font-semibold text-main">
              {t.signIn.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.signIn.body}</p>
            <p className="mt-2 text-xs leading-relaxed text-soft">{t.signIn.note}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-accent to-accent-2 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
            >
              {t.signIn.close}
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
