"use client";

import { cn } from "@/lib/utils/cn";
import { useI18n } from "@/components/providers/i18n-provider";
import type { SectionStatus } from "@/lib/sections";

const styles: Record<SectionStatus, string> = {
  live: "border-ok/30 bg-ok/10 text-ok",
  partial: "border-warn/30 bg-warn/10 text-warn",
  soon: "border-line-strong bg-main/5 text-muted",
};

const dots: Record<SectionStatus, string> = {
  live: "bg-ok",
  partial: "bg-warn",
  soon: "bg-soft",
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

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none",
        styles[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dots[status])} />
      {label}
    </span>
  );
}
