"use client";

import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils/cn";
import type { SectionStatus } from "@/lib/sections";

const tones: Record<SectionStatus, { text: string; dot: string }> = {
  live: { text: "text-ok", dot: "bg-ok" },
  partial: { text: "text-warn", dot: "bg-warn" },
  soon: { text: "text-soft", dot: "bg-soft" },
};

export function StatusPill({
  status,
  short = false,
  className,
}: {
  status: SectionStatus;
  short?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const label = short
    ? status === "live"
      ? t.status.liveShort
      : status === "partial"
        ? t.status.partialShort
        : t.status.soonShort
    : status === "live"
      ? t.status.live
      : status === "partial"
        ? t.status.partial
        : t.status.soon;

  const tone = tones[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[12px] font-medium leading-none",
        tone.text,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}
