"use client";

import { useEffect, useRef } from "react";

/**
 * The mark at the size it can be seen: the planet, its two gold orbits, and
 * أُفُق in the gold it was drawn in.
 *
 * The artwork is the source of the letterforms (the logotype is cut out of
 * it, gold on transparent), and the planet and the rings around it are drawn
 * here instead of being a picture, so they can actually turn and so the whole
 * thing stays sharp from 340px on a phone to 540px on a desktop.
 *
 * The motion lives in brand.css: every frame there is a transform or an
 * opacity, never a layout or a paint of the page. This file only adds the
 * two things a stylesheet cannot know — how far the page has scrolled and
 * where the pointer is — and it writes them as two custom properties from
 * inside a requestAnimationFrame, so a burst of scroll events still costs
 * one frame.
 */
export function HeroMark() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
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
    const onMove = (event: PointerEvent) => {
      if (reduce.matches || lite || !fine.matches) return;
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
    <div
      ref={ref}
      className="nx-ofoq"
      role="img"
      aria-label="أُفُق — OFOQ"
      style={
        {
          "--tx": 0,
          "--ty": 0,
          "--p": 0,
        } as React.CSSProperties
      }
    >
      <span className="nx-ofoq__haze" aria-hidden="true" />
      <span className="nx-ofoq__aura" aria-hidden="true" />
      <span className="nx-ofoq__orbit" aria-hidden="true">
        <span className="nx-ofoq__ring nx-ofoq__ring--a" />
        <span className="nx-ofoq__ring nx-ofoq__ring--b" />
      </span>
      <span className="nx-ofoq__planet" aria-hidden="true" />
      <span className="nx-ofoq__glint" aria-hidden="true" />
      <span className="nx-ofoq__orbit nx-ofoq__orbit--front" aria-hidden="true">
        <span className="nx-ofoq__ring" />
      </span>
      <span className="nx-ofoq__word">
        <img
          src="/brand/ofoq-word.webp"
          alt=""
          width={637}
          height={351}
          decoding="async"
        />
        <span className="nx-ofoq__shine" aria-hidden="true" />
      </span>
    </div>
  );
}
