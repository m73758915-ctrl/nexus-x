"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Broo floats at the side of every page standing still, exactly as in
 * Mohammed's reference image. Tapping him opens OFOQ AI.
 * Hidden on /ai itself.
 */
export function FloatingBroo() {
  const pathname = usePathname();
  if (pathname === "/ai") return null;

  return (
    <Link
      href="/ai"
      aria-label="برو · OFOQ AI"
      title="برو · OFOQ AI"
      className="group fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-[calc(12px+env(safe-area-inset-left))] z-50 sm:bottom-[calc(20px+env(safe-area-inset-bottom))] sm:left-[calc(20px+env(safe-area-inset-left))]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/broo-standing.webp"
        alt="برو"
        width={500}
        height={640}
        loading="lazy"
        decoding="async"
        className="h-auto w-20 drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)] transition duration-300 group-hover:scale-105 sm:w-24"
      />
    </Link>
  );
}
