/**
 * Staggers a block of content in on first paint. The movement is a CSS
 * animation and `--i` only sets its delay, so this costs no runtime, and
 * `prefers-reduced-motion` (or nx-lite) removes it entirely.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div className={className} style={{ "--i": Math.round(delay * 100) } as React.CSSProperties}>
      {children}
    </div>
  );
}
