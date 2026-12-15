import { useId } from "react";
import { cn } from "@/lib/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "nx-logo-mark relative grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent-3 via-accent to-accent-2 p-px shadow-[0_12px_30px_-16px_var(--nx-glow)]",
        className,
      )}
    >
      <span className="grid size-full place-items-center rounded-[15px] bg-panel-strong">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="24" y2="24">
              <stop offset="0%" stopColor="var(--nx-accent-3)" />
              <stop offset="55%" stopColor="var(--nx-accent)" />
              <stop offset="100%" stopColor="var(--nx-accent-2)" />
            </linearGradient>
          </defs>
          <path
            d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5"
            stroke={`url(#${gradientId})`}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </span>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {compact ? null : (
        <span className="flex flex-col leading-none">
          <span className="flex items-baseline gap-1 text-[15px] font-semibold tracking-[0.14em] text-main">
            NEXUS
            <span className="text-gradient text-[17px] tracking-normal">X</span>
          </span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] text-soft">
            One Universe
          </span>
        </span>
      )}
    </span>
  );
}
