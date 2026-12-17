"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Settings2, Volume2, VolumeX } from "lucide-react";
import { useMotion, type MotionPref } from "@/components/providers/motion-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { playClick } from "@/lib/audio/click";
import { cn } from "@/lib/utils/cn";

const copy = {
  ar: {
    title: "الإعدادات",
    motion: "الحركة",
    motionOptions: { on: "كاملة", reduced: "مخفّفة", off: "بلا حركة" } as Record<MotionPref, string>,
    sound: "الصوت",
    soundOn: "مفعّل",
    soundOff: "مكتوم",
    note: "اختيارك يُحفظ في هذا المتصفح. وإذا كان جهازك يطلب تقليل الحركة، فطلبه يسبق اختيار «كاملة».",
    close: "إغلاق",
  },
  en: {
    title: "Settings",
    motion: "Motion",
    motionOptions: { on: "Full", reduced: "Reduced", off: "Off" } as Record<MotionPref, string>,
    sound: "Sound",
    soundOn: "On",
    soundOff: "Muted",
    note: "Saved in this browser. If your device asks for reduced motion, that wins over “Full”.",
    close: "Close",
  },
};

export function SettingsMenu() {
  const { lang, t } = useI18n();
  const L = copy[lang];
  const { motion, sound, setMotion, setSound } = useMotion();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={L.title}
        aria-expanded={open}
        className={cn("nx-ghost rounded-lg p-2", open && "border-line-strong text-main")}
      >
        <Settings2 className="size-4" strokeWidth={1.75} />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={L.title}
          className="nx-glass nx-enter absolute end-0 top-[calc(100%+8px)] z-50 w-[248px] p-3"
        >
          <p className="nx-label">{L.title}</p>

          <p className="nx-xs mt-3 font-medium text-muted">{L.motion}</p>
          <div className="mt-1.5 flex flex-col gap-1">
            {(["on", "reduced", "off"] as MotionPref[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setMotion(value)}
                aria-pressed={motion === value}
                className={cn(
                  "flex items-center justify-between rounded-md px-2 py-1.5 text-[12px] transition-colors",
                  motion === value ? "bg-accent/10 text-main" : "text-muted hover:bg-main/[0.04]",
                )}
              >
                {L.motionOptions[value]}
                {motion === value ? <Check className="size-3.5 text-accent" strokeWidth={2.5} /> : null}
              </button>
            ))}
          </div>

          <p className="nx-xs mt-3 font-medium text-muted">{L.sound}</p>
          <button
            type="button"
            onClick={() => {
              const next = sound === "on" ? "off" : "on";
              setSound(next);
              if (next === "on") playClick();
            }}
            data-nx-sound-toggle
            aria-pressed={sound === "on"}
            className="mt-1.5 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[12px] text-muted transition-colors hover:bg-main/[0.04]"
          >
            <span className="flex items-center gap-1.5">
              {sound === "on" ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
              {sound === "on" ? L.soundOn : L.soundOff}
            </span>
            <span className="text-soft">{sound === "on" ? "🔊" : "—"}</span>
          </button>

          <p className="nx-xs mt-3 border-t border-line pt-2 leading-relaxed text-soft">{L.note}</p>
        </div>
      ) : null}
    </div>
  );
}
