/**
 * One deliberate transition per navigation: the new page rises 6px and fades
 * in over 220ms. It is a CSS animation on a single wrapper, so it costs no
 * JavaScript and no layout, and `prefers-reduced-motion` turns it off.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="nx-enter">{children}</div>;
}
