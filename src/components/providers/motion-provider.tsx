"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type MotionPref = "on" | "reduced" | "off";
export type SoundPref = "on" | "off";

interface MotionContextValue {
  motion: MotionPref;
  sound: SoundPref;
  setMotion: (next: MotionPref) => void;
  setSound: (next: SoundPref) => void;
}

const MotionContext = createContext<MotionContextValue | null>(null);
const MOTION_KEY = "nexus-motion";
const SOUND_KEY = "nexus-sound";

/**
 * The person's own choice about motion and sound, remembered locally.
 *
 * Sound starts off: nothing on this site makes a noise until the person turns
 * it on in the settings, and that choice is remembered.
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
  const [sound, setSoundState] = useState<SoundPref>("off");

  useEffect(() => {
    let storedMotion: MotionPref = "on";
    let storedSound: SoundPref = "off";
    try {
      const raw = window.localStorage.getItem(MOTION_KEY);
      if (raw === "on" || raw === "reduced" || raw === "off") storedMotion = raw;
      if (window.localStorage.getItem(SOUND_KEY) === "on") storedSound = "on";
    } catch {
      /* storage blocked: keep the defaults */
    }
    setMotionState(storedMotion);
    setSoundState(storedSound);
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

  const setSound = useCallback((next: SoundPref) => {
    setSoundState(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(
    () => ({ motion, sound, setMotion, setSound }),
    [motion, sound, setMotion, setSound],
  );
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion(): MotionContextValue {
  const ctx = useContext(MotionContext);
  if (!ctx) throw new Error("useMotion must be used inside MotionProvider");
  return ctx;
}
