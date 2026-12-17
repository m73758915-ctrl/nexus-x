"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookScene, type BookPhase } from "@/components/home/book3d/book-scene";

export default function BookPreview() {
  const [phase, setPhase] = useState<BookPhase>("hold");
  const [backdrop, setBackdrop] = useState(true);
  const [mirror, setMirror] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("phase") as BookPhase | null;
    if (p) setPhase(p);
    if (params.get("backdrop") === "0") setBackdrop(false);
    if (params.get("mirror") === "0") setMirror(false);
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: backdrop ? "#0b1712" : "transparent" }}>
      <BookScene phase={phase} title="NEXUS X" tagline="كل ما تحتاجه. كون واحد." backdrop={backdrop} mirror={mirror} modelUrl={new URLSearchParams(window.location.search).get("model") || undefined} />
    </div>,
    document.body,
  );
}
