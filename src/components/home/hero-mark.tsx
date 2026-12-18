"use client";

import { useEffect, useRef } from "react";

/**
 * The hero is his artwork, the whole of it: the planet, the city on the
 * horizon, the gold أُفُق cut across it, OFOQ and Beyond Every Limit beneath.
 * The picture is the mark and it is the only place the name appears in the
 * hero — setting OFOQ again under it would say the same thing twice.
 *
 * What moves is the light, never the drawing: a warm band crossing the gold,
 * the glow behind the planet breathing, and a drift slow enough that the
 * picture reads as alive rather than animated. The picture itself is never
 * cropped, skewed or recoloured; it is fitted whole at whatever size the
 * column gives it.
 *
 * The stylesheet owns the animation. This file only feeds it how far the page
 * has scrolled, from inside a requestAnimationFrame, so a burst of scroll
 * events costs one frame.
 */
export function HeroMark() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lite = document.documentElement.classList.contains("nx-lite");
    let queued = 0;

    const flush = () => {
      queued = 0;
      const p = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
      el.style.setProperty("--p", p.toFixed(3));
    };
    const onScroll = () => {
      if (reduce.matches || lite) return;
      if (!queued) queued = requestAnimationFrame(flush);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    flush();

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (queued) cancelAnimationFrame(queued);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="nx-art"
      role="img"
      aria-label="أُفُق — OFOQ · Beyond Every Limit"
      style={{ "--p": 0 } as React.CSSProperties}
    >
      <span className="nx-art__glow" aria-hidden="true" />
      {/* Three plain wrappers, one single-layer mask each: the dissolve is the
          same shape as before, but nothing relies on mask-composite, and no
          masked element is also animated. Firefox and Chrome on some Android
          GPUs painted nothing at all when the three gradients were composited
          on the animated image. */}
      <span className="nx-art__frame">
        <span className="nx-art__fade-x">
          <span className="nx-art__fade-y">
            <span className="nx-art__drift">
        <img
          className="nx-art__img"
          src="/brand/ofoq-art-1080.webp"
          srcSet="/brand/ofoq-art-480.webp 480w, /brand/ofoq-art-760.webp 760w, /brand/ofoq-art-1080.webp 1080w"
          sizes="(max-width: 640px) 92vw, 540px"
          width={1080}
          height={1080}
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
        <span className="nx-art__clip" aria-hidden="true">
          <span className="nx-art__shine" />
        </span>
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}
