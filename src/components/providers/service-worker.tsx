"use client";

import { useEffect } from "react";

/**
 * Registers the offline cache. Production build only, so dev reloads stay clean.
 * When a new version of the worker is waiting, it takes over and the page
 * reloads once, so the user is never stuck on an old build.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    // Reload only when a new worker replaces an old one; the first install
    // takes control silently and the page keeps running as it is.
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    const onControllerChange = () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const register = () => {
      navigator.serviceWorker
        // updateViaCache "none": the worker script itself is revalidated on
        // every check, so a deploy is noticed on the next page load instead of
        // whenever the browser decides its HTTP cache has expired.
        .register("/sw.js", { updateViaCache: "none" })
        .then((registration) => {
          if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                installing.postMessage({ type: "SKIP_WAITING" });
              }
            });
          });
        })
        .catch(() => {
          /* offline support is a bonus; the app works without it */
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, []);

  return null;
}
