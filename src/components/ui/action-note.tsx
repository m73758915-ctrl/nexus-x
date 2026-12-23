"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, X } from "lucide-react";
import { dismissNotice, subscribeNotice, type NoticeItem } from "@/lib/ui/notice";
import { cn } from "@/lib/utils/cn";

/**
 * The single line where an action reports back. It sits above the page rather
 * than inside a card, so a save in one panel and a delete in another land in
 * the same place, and it never shifts the layout underneath.
 */
export function ActionNote() {
  const [item, setItem] = useState<NoticeItem | null>(null);

  useEffect(() => subscribeNotice(setItem), []);

  if (!item) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[7.75rem] z-50 flex justify-center px-4 print:hidden lg:bottom-4">
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-auto flex max-w-[min(560px,100%)] items-start gap-2 rounded-xl border px-3 py-2 text-[12px] leading-relaxed shadow-[0_10px_30px_rgba(0,0,0,0.28)] backdrop-blur-xl",
          item.tone === "error"
            ? "border-danger/40 bg-panel text-danger"
            : "border-ok/35 bg-panel text-main",
        )}
      >
        {item.tone === "error" ? (
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} />
        ) : (
          <Check className="mt-0.5 size-3.5 shrink-0 text-ok" strokeWidth={2} />
        )}
        <span className="min-w-0 flex-1 break-words">{item.text}</span>
        <button
          type="button"
          onClick={dismissNotice}
          aria-label="×"
          className="shrink-0 rounded p-0.5 text-soft transition hover:text-main"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
