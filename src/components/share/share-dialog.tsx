"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link2, X } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { CopyButton } from "@/components/ui/copy-button";
import { encodeShare, shareHref, type SharePayload } from "@/lib/share/link";

export function ShareDialog({ payload, onClose }: { payload: SharePayload | null; onClose: () => void }) {
  const { t } = useI18n();
  const L = t.share;
  const [link, setLink] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!payload) {
      setLink("");
      setFailed(false);
      return;
    }
    let alive = true;
    setFailed(false);
    setLink("");
    encodeShare(payload)
      .then((encoded) => {
        if (alive) setLink(shareHref(encoded));
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [payload, onClose]);

  const long = link.length > 6000;

  return (
    <AnimatePresence>
      {payload ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <div
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--nx-bg)_72%,transparent)] backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={L.dialogTitle}
            className="glass-strong relative w-full max-w-lg rounded-2xl p-4 shadow-[0_40px_120px_-50px_rgba(0,0,0,0.7)]"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-start gap-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-accent/10 text-accent">
                <Link2 className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-main">{L.dialogTitle}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-soft">{L.body}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={L.close}
                className="shrink-0 rounded-lg border border-line p-1.5 text-soft transition hover:text-main"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-line bg-main/[0.03] px-2.5 py-2">
              <p className="max-h-24 overflow-y-auto break-all font-mono text-[10.5px] leading-relaxed text-muted" dir="ltr">
                {link || L.building}
              </p>
            </div>

            {long ? <p className="mt-2 text-[10.5px] leading-relaxed text-warn">{L.tooLong}</p> : null}
            {failed ? <p className="mt-2 text-[10.5px] leading-relaxed text-danger">{L.broken}</p> : null}

            <div className="mt-3 flex items-center gap-2">
              <CopyButton value={link} label={L.copy} className="px-3 py-1.5" />
              <button
                type="button"
                onClick={onClose}
                className="ms-auto rounded-xl border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:text-main"
              >
                {L.close}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
