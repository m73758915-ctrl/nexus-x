"use client";

import { useEffect, useRef } from "react";

/**
 * The mark, as an object rather than an icon: a glass disc with the X inside,
 * a warm halo breathing behind it, and a sheen that crosses the face. Scroll
 * drives a small scale and turn, the pointer tips it (desktop only), and both
 * stop entirely under prefers-reduced-motion while the disc stays painted.
 */
export function HeroMark() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let queued = 0;

    const flush = () => {
      queued = 0;
      const p = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
      el.style.setProperty("--p", p.toFixed(3));
    };
    const onScroll = () => {
      if (reduce.matches) return;
      if (!queued) queued = requestAnimationFrame(flush);
    };
    const onMove = (event: PointerEvent) => {
      if (reduce.matches || !fine.matches) return;
      const rect = el.getBoundingClientRect();
      const tx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const ty = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      el.style.setProperty("--tx", tx.toFixed(3));
      el.style.setProperty("--ty", ty.toFixed(3));
    };
    const onLeave = () => {
      el.style.setProperty("--tx", "0");
      el.style.setProperty("--ty", "0");
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    flush();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      if (queued) cancelAnimationFrame(queued);
    };
  }, []);

  return (
    <div ref={ref} className="nx-mark" aria-hidden="true">
      <span className="nx-mark__halo" />
      <span className="nx-mark__float">
      <span className="nx-mark__disc">
        <span className="nx-mark__sheen" />
        <svg viewBox="0 0 24 24" className="nx-mark__x" aria-hidden="true">
          <defs>
            <linearGradient id="nx-mark-stroke" x1="0" y1="0" x2="24" y2="24">
              <stop offset="0%" stopColor="var(--nx-accent-3)" />
              <stop offset="55%" stopColor="var(--nx-accent)" />
              <stop offset="100%" stopColor="var(--nx-accent-2)" />
            </linearGradient>
          </defs>
          <path
            d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5"
            stroke="url(#nx-mark-stroke)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
      </span>
    </div>
  );
}
