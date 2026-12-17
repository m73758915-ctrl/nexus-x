"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BROO_WAVING } from "@/components/ai/broo-waving";

/**
 * Broo floats at the side of every page as one animated image; only his
 * raised hand waves, his body stays still. Tapping him opens NEXUS AI.
 * Hidden on /ai itself.
 */
export function FloatingBroo() {
  const pathname = usePathname();
  if (pathname === "/ai") return null;

  return (
    <Link
      href="/ai"
      aria-label="برو · NEXUS AI"
      title="برو · NEXUS AI"
      className="group fixed bottom-3 left-3 z-50 sm:bottom-5 sm:left-5"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={BROO_WAVING}
        alt="برو يلوّح بيده"
        className="h-auto w-20 drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)] transition duration-300 group-hover:scale-105 sm:w-24"
      />
    </Link>
  );
}
