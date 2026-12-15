"use client";

import { useEffect, useState } from "react";

/**
 * Keeps a code box as tall as the code inside it, up to `max` pixels.
 *
 * A textarea with a fixed height silently hides the rest of the code: on a
 * phone a four-line sample wraps to ten lines and the last visible line stops
 * mid-attribute, which reads as a broken, half-written tag. Growing the box
 * means the whole example is on screen and the preview under it can be compared
 * with the code line by line.
 *
 * The returned value is a callback ref, so the measurement starts when the box
 * actually mounts (a tab that was not open yet) and again whenever the code
 * changes.
 */
export function useAutoGrow(value: string, max = 620) {
  const [node, setNode] = useState<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!node) return;

    const fit = () => {
      node.style.height = "auto";
      const needed = node.scrollHeight + 2;
      node.style.height = `${Math.min(needed, max)}px`;
      node.style.overflowY = needed > max ? "auto" : "hidden";
    };

    fit();

    // Measure again when the column's width changes: the same code wraps to
    // more lines in a narrower column. The wrapper is observed rather than the
    // box itself, so setting the height cannot feed back into the observer.
    const box = node.parentElement ?? node;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    window.addEventListener("resize", fit);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [node, value, max]);

  return setNode;
}
