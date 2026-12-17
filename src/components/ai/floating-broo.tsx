"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BROO_WAVING } from "@/components/ai/broo-waving";

/** Broo floats at the side of every page, waving; tapping him opens NEXUS AI. */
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
      <span className="block w-20 origin-bottom transition duration-300 group-hover:scale-105 motion-safe:animate-[broo-wave_2.4s_ease-in-out_infinite] sm:w-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BROO_WAVING}
          alt="برو يلوّح بيده"
          className="h-auto w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
        />
      </span>
      <span className="rounded-full border border-gold/50 bg-black/80 px-2.5 py-0.5 text-[11px] font-bold text-gold backdrop-blur">
        برو 👋
      </span>
      <style>{`@keyframes broo-wave{0%,100%{transform:translateY(0) rotate(0deg)}20%{transform:translateY(-6px) rotate(-4deg)}40%{transform:translateY(-8px) rotate(4deg)}60%{transform:translateY(-6px) rotate(-4deg)}80%{transform:translateY(-2px) rotate(2deg)}}`}</style>
    </Link>
  );
}
