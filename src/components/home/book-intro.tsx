"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/components/providers/i18n-provider";
import { useMotion } from "@/components/providers/motion-provider";
import { BookObject, type BookPhase } from "@/components/home/book-object";
import { BookScene } from "@/components/home/book3d/book-scene";
import { useTheme } from "@/components/providers/theme-provider";

const copy = {
  ar: {
    name: "NEXUS X",
    tagline: "كل ما تحتاجه. كون واحد.",
    skip: "تخطّي",
    hint: "المس الشاشة للتخطّي",
  },
  en: {
    name: "NEXUS X",
    tagline: "Everything you need. One universe.",
    skip: "Skip",
    hint: "Tap anywhere to skip",
  },
};

const VISIT_KEY = "nexus-book-intro-v1";

/**
 * The book, once per visit.
 *
 * The cover is closed on entry, opens on its spine, turns its pages, and the
 * site's sections rise out of the middle spread. From the moment they are out
 * the scene stays alive: the sections keep rising and drifting, and the book
 * keeps breathing, straight through the hand-off to the landing page, where the
 * same living object stays on screen. What never happens is a second opening:
 * the sequence is remembered for the visit, so it plays once and only plays
 * again on a fresh visit. Any tap or key skips straight to the site, and the
 * whole thing is skipped on a shared link, on the offline page, and when the
 * person has turned motion off.
 */
export function BookIntro() {
  const { lang } = useI18n();
  const { motion } = useMotion();
  const { theme } = useTheme();
  // ?intro=3d puts the scene in front of this person only; everyone else keeps
  // the drawing. It is off unless the parameter is there.
  const [three, setThree] = useState(false);
  useEffect(() => {
    setThree(new URLSearchParams(window.location.search).get("intro") === "3d");
  }, []);
  const pathname = usePathname();
  const L = copy[lang];
  const [phase, setPhase] = useState<BookPhase | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const dismiss = useCallback(() => {
    clearTimers();
    setLeaving(true);
    timers.current.push(
      window.setTimeout(() => {
        setPhase(null);
        setLeaving(false);
      }, 320),
    );
  }, [clearTimers]);

  useEffect(() => {
    if (pathname.startsWith("/share") || pathname.startsWith("/offline")) return;

    let seen = false;
    try {
      seen = window.sessionStorage.getItem(VISIT_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;

    try {
      window.sessionStorage.setItem(VISIT_KEY, "1");
    } catch {
      /* storage blocked: play it, and let it play again next time */
    }

    if (motion === "off") return;

    // A still frame of one phase, for checking the sequence while building it.
    if (process.env.NODE_ENV !== "production") {
      const forced = new URLSearchParams(window.location.search).get("book");
      if (forced === "closed" || forced === "opening" || forced === "flipping" || forced === "reveal" || forced === "hold") {
        setPhase(forced);
        return clearTimers;
      }
    }

    const reduce =
      motion === "reduced" ||
      (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    if (reduce) {
      // Still one honest frame of the settled scene, then the site.
      setPhase("hold");
      timers.current.push(window.setTimeout(() => dismiss(), 1100));
      return clearTimers;
    }

    setPhase("closed");
    const at = (ms: number, fn: () => void) => {
      timers.current.push(window.setTimeout(fn, ms));
    };
    at(620, () => setPhase("opening"));
    at(1500, () => setPhase("flipping"));
    at(2350, () => setPhase("reveal"));
    at(3180, () => setPhase("hold"));
    at(4020, () => dismiss());

    return clearTimers;
  }, [pathname, motion, dismiss, clearTimers]);

  // let the landing page know the room is free again, so it does not build its
  // own scene while this one is still on screen
  useEffect(() => {
    if (!phase) {
      window.dispatchEvent(new Event("nx-intro-done"));
      return;
    }
    window.dispatchEvent(new Event("nx-intro-start"));
  }, [phase]);

  useEffect(() => {
    if (!phase) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
        dismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, dismiss]);

  if (!phase) return null;

  return (
    <div
      className="nx-intro"
      data-scene={three ? "3d" : "flat"}
      data-leaving={leaving ? "true" : "false"}
      onPointerDown={dismiss}
      role="presentation"
    >
      {three ? (
        <BookScene phase={phase} title={L.name} tagline={L.tagline} mirror={lang === "ar"} light={theme === "light"} backdrop live={phase === "hold"} />
      ) : (
        <BookObject phase={phase} title={L.name} tagline={L.tagline} live={phase === "hold"} />
      )}
      <button type="button" className="nx-intro__skip" onClick={dismiss}>
        {L.skip}
      </button>
      <p className="nx-intro__hint">{L.hint}</p>
    </div>
  );
}
