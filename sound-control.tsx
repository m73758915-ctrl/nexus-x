"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useMotion } from "@/components/providers/motion-provider";
import { ambientPlaying, startAmbient, stopAmbient } from "@/lib/audio/ambient";

/**
 * The landing page's sound control, drawn as part of the mark rather than as a
 * browser default: a gold hairline pill with a small orbit in it that turns
 * only while the room is actually sounding.
 *
 * Pressing it is the only thing that starts the bed. A remembered "on" from a
 * previous visit is a preference, not permission to make noise the moment the
 * page opens, so the first press of a new visit is what starts it.
 */
const copy = {
  ar: { label: "صوت", on: "الصوت يعمل، اضغط للإيقاف", off: "اضغط لتشغيل صوت هادئ" },
  en: { label: "Sound", on: "Sound is on, press to stop", off: "Press for a quiet room tone" },
};

export function SoundControl() {
  const { lang } = useI18n();
  const { sound, setSound } = useMotion();
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const L = copy[lang];

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setBlocked(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);

  // the bed never outlives the page or runs behind a hidden tab
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        stopAmbient();
        setPlaying(false);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      stopAmbient();
    };
  }, []);

  const press = useCallback(() => {
    if (ambientPlaying()) {
      stopAmbient();
      setPlaying(false);
      setSound("off");
      return;
    }
    setSound("on");
    startAmbient();
    setPlaying(ambientPlaying());
  }, [setSound]);

  return (
    <button
      type="button"
      onClick={press}
      aria-pressed={playing}
      aria-label={playing ? L.on : L.off}
      title={playing ? L.on : L.off}
      data-on={sound === "on"}
      className="nx-sound"
    >
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true" focusable="false">
        <ellipse
          cx="12"
          cy="12"
          rx="9.4"
          ry="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.1"
          opacity="0.65"
          transform="rotate(-18 12 12)"
        />
        <circle cx="12" cy="12" r="3.4" fill="currentColor" opacity="0.9" />
        <g className={playing ? "nx-sound__orbit" : undefined}>
          <circle cx="21" cy="9.2" r="1.5" fill="currentColor" />
        </g>
      </svg>
      <span className="nx-sound__label">{L.label}</span>
    </button>
  );
}
