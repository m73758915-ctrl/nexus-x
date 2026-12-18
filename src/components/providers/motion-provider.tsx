"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type MotionPref = "on" | "reduced" | "off";

interface MotionContextValue {
  motion: MotionPref;
  setMotion: (next: MotionPref) => void;
}

const MotionContext = createContext<MotionContextValue | null>(null);
const MOTION_KEY = "nexus-motion";

/**
 * The person's own choice about motion, remembered locally.
 *
 * It only ever narrows what the device and the operating system allow:
 * `prefers-reduced-motion` still stops everything, because that is the person
 * telling their system they do not want motion. "reduced" keeps one slow
 * background layer and drops interaction transitions; "off" stops it all.
 */
function applyMotion(pref: MotionPref) {
  const root = document.documentElement;
  root.classList.toggle("nx-motion-reduced", pref === "reduced");
  root.classList.toggle("nx-motion-off", pref === "off");
  root.dataset.motion = pref;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [motion, setMotionState] = useState<MotionPref>("on");

  useEffect(() => {
    let storedMotion: MotionPref = "on";
    try {
      const raw = window.localStorage.getItem(MOTION_KEY);
      if (raw === "on" || raw === "reduced" || raw === "off") storedMotion = raw;
    } catch {
      /* storage blocked: keep the defaults */
    }
    setMotionState(storedMotion);
    applyMotion(storedMotion);
  }, []);

  const setMotion = useCallback((next: MotionPref) => {
    setMotionState(next);
    applyMotion(next);
    try {
      window.localStorage.setItem(MOTION_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ motion, setMotion }), [motion, setMotion]);
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion(): MotionContextValue {
  const ctx = useContext(MotionContext);
  if (!ctx) throw new Error("useMotion must be used inside MotionProvider");
  return ctx;
}
