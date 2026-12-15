/**
 * The site's background: two drifting light bands, a third that travels at its
 * own pace, a hairline of grain and a vignette. CSS only: the bands animate
 * `transform` on their own, so the work happens on the compositor and never on
 * the main thread. globals.css stops them completely under
 * `prefers-reduced-motion`, and the grain and vignette stay either way.
 */
export function Background() {
  return (
    <div className="nx-bg" aria-hidden="true">
      <div className="nx-bg__layer nx-bg__layer--a" />
      <div className="nx-bg__layer nx-bg__layer--b" />
      <div className="nx-bg__layer nx-bg__layer--c" />
      <div className="nx-bg__vignette" />
      <div className="nx-bg__grain" />
    </div>
  );
}
