"use client";

import { sections } from "@/lib/sections";
import { cn } from "@/lib/utils/cn";

export type BookPhase = "closed" | "opening" | "flipping" | "reveal" | "hold";

/**
 * The mark, as an object: a closed book with the name on the cover that opens
 * on its spine to a two-page spread, and out of the middle pages come the
 * site's own sections — each with its own icon, so the book releases the site
 * itself rather than a symbol of it.
 *
 * The phase drives three custom properties through CSS transitions, so the
 * sequence is transform and opacity only: no layout, no per-frame JavaScript.
 * `live` keeps the settled scene alive — the sections keep rising out of the
 * pages and drifting — without ever replaying the opening itself.
 */
export function BookObject({
  phase,
  title,
  tagline,
  live = false,
  className,
}: {
  phase: BookPhase;
  title: string;
  tagline?: string;
  live?: boolean;
  className?: string;
}) {
  const open = phase === "closed" ? 0 : 1;
  const flip = phase === "flipping" || phase === "reveal" || phase === "hold" ? 1 : 0;
  const chips = phase === "reveal" || phase === "hold" ? 1 : 0;

  const released = sections.filter((section) => section.key !== "home");

  return (
    <div
      className={cn("nx-book", live && "nx-book--live", className)}
      style={
        {
          "--open": open,
          "--flip": flip,
          "--chips": chips,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="nx-book__stage">
        <div className="nx-book__spread">
          <span className="nx-book__base" />
          <span className="nx-book__page nx-book__page--l" />
          <span className="nx-book__page nx-book__page--r" />
          <span className="nx-book__gutter" />

          <span className="nx-book__leaf" />
          <span className="nx-book__leaf nx-book__leaf--b" />
          <span className="nx-book__leaf nx-book__leaf--c" />

          {released.map((section, index) => {
            // Two rows above the book, spread evenly: always clear of the pages,
            // and always inside a 390px screen.
            const spread = released.length > 1 ? index / (released.length - 1) : 0.5;
            const x = spread * 2 - 1;
            const lift = 0.44 + 0.12 * (1 - x * x) + (index % 2 === 0 ? 0 : 0.075);
            const dx = x * 0.5;
            const dy = -lift;
            const Icon = section.icon;
            return (
              <span
                key={section.key}
                className="nx-book__chip"
                style={
                  {
                    "--dx": `calc(var(--w) * ${dx.toFixed(3)})`,
                    "--dy": `calc(var(--w) * ${dy.toFixed(3)})`,
                    "--d": `${index * 65}ms`,
                  } as React.CSSProperties
                }
              >
                <span
                  className="nx-book__chip-inner"
                  style={
                    {
                      "--cycle": `${13 + (index % 4) * 1.7}s`,
                      "--delay": `${index * 0.9}s`,
                    } as React.CSSProperties
                  }
                >
                  <Icon />
                </span>
              </span>
            );
          })}

          <span className="nx-book__cover">
            <span className="nx-book__cover-inner" />
            <span className="nx-book__name">{title}</span>
            <span className="nx-book__rule" />
            {tagline ? <span className="nx-book__tagline">{tagline}</span> : null}
          </span>
        </div>
      </div>
    </div>
  );
}
