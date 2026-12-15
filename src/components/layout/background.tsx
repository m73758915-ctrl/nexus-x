/**
 * The site's background, as two drifting gradient layers and one hairline
 * grid. CSS only: the layers animate `transform` on their own, so the work
 * happens on the compositor and never on the main thread. globals.css stops
 * them completely under `prefers-reduced-motion`, and drops the second layer
 * in `nx-lite` mode and on small screens.
 */
export function Background() {
  return (
    <div className="nx-bg" aria-hidden="true">
      <div className="nx-bg__layer nx-bg__layer--a" />
      <div className="nx-bg__layer nx-bg__layer--b" />
      <div className="nx-bg__grid" />
    </div>
  );
}
