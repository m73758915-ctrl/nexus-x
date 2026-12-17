"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BROO_AVATAR } from "@/components/ai/broo-avatar";

/** Broo floats at the side of every page; tapping him opens NEXUS AI. */
export function FloatingBroo() {
  const pathname = usePathname();
  if (pathname === "/ai") return null;

  return (
    <Link
      href="/ai"
      aria-label="برو · NEXUS AI"
      title="برو · NEXUS AI"
      className="group fixed bottom-4 left-4 z-50 flex flex-col items-center gap-1 sm:bottom-6 sm:left-6"
    >
      <span className="block size-16 overflow-hidden rounded-full border-2 border-gold/70 bg-black shadow-[0_0_0_5px_var(--nx-accent-soft),0_18px_40px_-14px_var(--nx-accent)] transition duration-300 group-hover:scale-105 motion-safe:animate-[broo-float_3.2s_ease-in-out_infinite] sm:size-20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={BROO_AVATAR} alt="برو" className="size-full object-cover" />
      </span>
      <span className="rounded-full border border-gold/50 bg-black/80 px-2.5 py-0.5 text-[11px] font-bold text-gold backdrop-blur">
        برو
      </span>
      <style>{`@keyframes broo-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}`}</style>
    </Link>
  );
}
