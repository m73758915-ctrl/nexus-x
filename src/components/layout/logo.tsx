"use client";

import { useId } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * The mark, small: the planet and its two gold orbits, with no type in it.
 * At the sizes the shell uses it (24–40px) the logotype would be unreadable,
 * so the shell carries the letters as text beside this and the artwork's
 * planet stands in for the whole thing.
 */
export function LogoMark({ className }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const planet = `ofoq-planet-${uid}`;
  const gold = `ofoq-gold-${uid}`;
  const glint = `ofoq-glint-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-9 shrink-0 overflow-visible", className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={planet} cx="34%" cy="24%" r="86%">
          <stop offset="0%" stopColor="#2e9b76" />
          <stop offset="46%" stopColor="#0d5c46" />
          <stop offset="100%" stopColor="#03140f" />
        </radialGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7e6bd" />
          <stop offset="52%" stopColor="#e6c886" />
          <stop offset="100%" stopColor="#a97f34" />
        </linearGradient>
        <radialGradient id={glint} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff8e6" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#fff8e6" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="nx-brand-mark__rings">
        <ellipse
          cx="24"
          cy="24"
          rx="21.6"
          ry="8.2"
          fill="none"
          stroke={`url(#${gold})`}
          strokeWidth="1.5"
          transform="rotate(-19 24 24)"
          opacity="0.92"
        />
        <ellipse
          cx="24"
          cy="24"
          rx="18.6"
          ry="6.6"
          fill="none"
          stroke={`url(#${gold})`}
          strokeWidth="0.9"
          transform="rotate(21 24 24)"
          opacity="0.5"
        />
      </g>

      <circle cx="24" cy="24" r="12.8" fill={`url(#${planet})`} />
      <circle
        cx="24"
        cy="24"
        r="12.8"
        fill="none"
        stroke={`url(#${gold})`}
        strokeWidth="0.9"
        opacity="0.55"
      />
      <circle cx="19.4" cy="17.6" r="4.6" fill={`url(#${glint})`} />
      <circle cx="39.4" cy="13.6" r="2.1" fill={`url(#${gold})`} />
    </svg>
  );
}

/**
 * The lockup the shell shows: the mark, then أُفُق as live text with OFOQ
 * under it. The Arabic is real text here rather than the artwork, so it is
 * selectable, searchable and set in the interface's own Arabic face.
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {compact ? null : (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="nx-brand-ar">أُفُق</span>
          <span className="nx-brand-en mt-1">OFOQ</span>
        </span>
      )}
    </span>
  );
}
