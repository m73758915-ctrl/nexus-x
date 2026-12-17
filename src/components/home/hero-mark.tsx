"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { BookObject } from "@/components/home/book-object";
import { BookScene } from "@/components/home/book3d/book-scene";
import { useTheme } from "@/components/providers/theme-provider";

const copy = {
  ar: { tagline: "كل ما تحتاجه. كون واحد." },
  en: { tagline: "Everything you need. One universe." },
};

/**
 * The mark on the landing page: the book itself, open, with the site's
 * sections still rising out of its pages — the same object the intro opens,
 * kept alive rather than frozen. A warm halo sits behind it, the pointer tips
 * it a few degrees on a desktop, and all of that stops under reduced motion
 * while the scene stays painted.
 */
export function HeroMark() {
  const { lang } = useI18n();
  const { theme } = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const [three, setThree] = useState(false);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    const on = new URLSearchParams(window.location.search).get("intro") === "3d";
    setThree(on);
    if (!on) return;
    // one scene at a time: wait for the intro to leave before building this one
    const done = () => setReady(true);
    window.addEventListener("nx-intro-done", done);
    const timer = window.setTimeout(done, 6500);
    return () => {
      window.removeEventListener("nx-intro-done", done);
      window.clearTimeout(timer);
    };
  }, []);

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
    <div ref={ref} className="nx-mark nx-mark--book">
      <span className="nx-mark__halo" />
      <div className="nx-mark__tilt">
        {three && ready ? (
          <BookScene phase="hold" title="NEXUS X" tagline={copy[lang].tagline} mirror={lang === "ar"} light={theme === "light"} live />
        ) : (
          <BookObject phase="hold" title="NEXUS X" tagline={copy[lang].tagline} live />
        )}
      </div>
    </div>
  );
}
