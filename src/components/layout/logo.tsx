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
          {/* the mark is a book now: two pages and a spine */}
          <path
            d="M12 7.1c-1.5-1.1-3.4-1.6-5.4-1.4-.4 0-.7.4-.7.8v9.4c0 .4.3.8.7.8 1.8-.2 3.6.2 4.9 1.2.3.2.7.2 1 0 1.3-1 3.1-1.4 4.9-1.2.4 0 .7-.4.7-.8V6.5c0-.4-.3-.8-.7-.8-2-.2-3.9.3-5.4 1.4Z"
            stroke={`url(#${gradientId})`}
            strokeWidth="1.7"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M12 7.3v9.4"
            stroke={`url(#${gradientId})`}
            strokeWidth="1.5"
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
            <span className="text-[17px] tracking-normal text-gold">X</span>
          </span>
        </span>
      )}
    </span>
  );
}
