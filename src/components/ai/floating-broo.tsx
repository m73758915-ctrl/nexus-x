"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BROO_BODY } from "@/components/ai/broo-body";
import { BROO_ARM } from "@/components/ai/broo-arm";

/**
 * Broo floats at the side of every page; only his raised hand waves
 * (the arm layer rotates around the shoulder, the body stays still).
 * Tapping him opens NEXUS AI. Hidden on /ai itself.
 */
export function FloatingBroo() {
  const pathname = usePathname();
  if (pathname === "/ai") return null;

  return (
    <Link
      href="/ai"
      aria-label="برو · NEXUS AI"
      title="برو · NEXUS AI"
      className="group fixed bottom-3 left-3 z-50 flex flex-col items-center gap-0.5 sm:bottom-5 sm:left-5"
    >
      <span className="relative block w-20 transition duration-300 group-hover:scale-105 sm:w-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BROO_BODY}
          alt="برو يلوّح بيده"
          className="h-auto w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BROO_ARM}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full origin-[32.3%_44.2%] motion-safe:animate-[broo-hand-wave_1.6s_ease-in-out_infinite]"
        />
      </span>
      <span className="rounded-full border border-gold/50 bg-black/80 px-2.5 py-0.5 text-[11px] font-bold text-gold backdrop-blur">
        برو 👋
      </span>
      <style>{`@keyframes broo-hand-wave{0%,100%{transform:rotate(-13deg)}50%{transform:rotate(13deg)}}`}</style>
    </Link>
  );
}
