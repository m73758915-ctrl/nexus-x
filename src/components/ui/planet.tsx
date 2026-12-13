"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils/cn";

/** The hero ornament: one glowing planet with two orbit rings. No mascot, no clutter. */
export function Planet({ className }: { className?: string }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={cn("relative aspect-square w-full max-w-[420px]", className)}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-[8%] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--nx-accent) 55%, transparent), transparent 62%), radial-gradient(circle at 70% 72%, color-mix(in srgb, var(--nx-accent-2) 45%, transparent), transparent 58%)",
          opacity: 0.55,
        }}
      />
      <svg viewBox="0 0 400 400" className="relative size-full" aria-hidden="true">
        <defs>
          <radialGradient id="nx-planet-sphere" cx="34%" cy="28%" r="78%">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--nx-accent-3) 92%, white)" />
            <stop offset="42%" stopColor="var(--nx-accent)" />
            <stop offset="78%" stopColor="color-mix(in srgb, var(--nx-accent-2) 70%, #0b1030)" />
            <stop offset="100%" stopColor="#070a1a" />
          </radialGradient>
          <linearGradient id="nx-planet-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--nx-accent-2)" stopOpacity="0.9" />
            <stop offset="50%" stopColor="var(--nx-accent-3)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--nx-accent-2)" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        <circle cx="200" cy="200" r="104" fill="url(#nx-planet-sphere)" />
        <circle
          cx="200"
          cy="200"
          r="104"
          fill="none"
          stroke="color-mix(in srgb, var(--nx-accent-2) 60%, transparent)"
          strokeWidth="1"
          opacity="0.5"
        />
        <ellipse
          cx="200"
          cy="200"
          rx="146"
          ry="56"
          fill="none"
          stroke="url(#nx-planet-ring)"
          strokeWidth="1.4"
          transform="rotate(-22 200 200)"
        />
        <ellipse
          cx="200"
          cy="200"
          rx="176"
          ry="70"
          fill="none"
          stroke="url(#nx-planet-ring)"
          strokeWidth="1"
          strokeDasharray="2 7"
          opacity="0.75"
          transform="rotate(-22 200 200)"
        />
        <circle cx="330" cy="118" r="4" fill="var(--nx-accent-2)" />
        <circle cx="72" cy="286" r="3" fill="var(--nx-accent-3)" />
      </svg>

      {!reduce ? (
        <motion.div
          className="absolute inset-0"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        >
          <span className="absolute end-[14%] top-[16%] size-1.5 rounded-full bg-accent-2 shadow-[0_0_14px_4px_color-mix(in_srgb,var(--nx-accent-2)_45%,transparent)]" />
        </motion.div>
      ) : null}
    </motion.div>
  );
}
