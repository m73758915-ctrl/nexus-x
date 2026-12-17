import type { NextConfig } from "next";

/**
 * Headers that are the same on every response.
 *
 * The Content-Security-Policy is NOT here: it carries a per-request nonce and
 * is set in `src/middleware.ts`. Everything below is static.
 */
const securityHeaders = [
  // Force HTTPS for two years, including subdomains.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Never let the browser guess a content type.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Belt and braces with the CSP's frame-ancestors: nobody may frame the site.
  { key: "X-Frame-Options", value: "DENY" },
  // Full URL stays same-origin; other sites get the bare origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The site uses none of these APIs, so the browser refuses them outright. The
  // camera is the one exception, allowed only to this origin: the study room
  // offers it as an optional presence camera, and it is never on unless the
  // person turns it on. The microphone stays refused everywhere.
  {
    key: "Permissions-Policy",
    value:
      "accelerometer=(), bluetooth=(), camera=(self), display-capture=(), geolocation=(), gyroscope=(), hid=(), magnetometer=(), microphone=(), midi=(), payment=(), serial=(), usb=(), interest-cohort=()",
  },
  // Isolate this browsing context from any opener it did not create.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  // Do not advertise the framework.
  poweredByHeader: false,
  // Production browser source maps would hand out the full source tree.
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Skulpt compiles Python to JS. Allow eval only in this dedicated worker,
        // not in the app, and prevent network reads or writes from the interpreter.
        source: "/python-runtime/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none'; worker-src 'none'; frame-ancestors 'none'" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // The service worker decides what every other request may cache, so
        // its own script must be revalidated every time it is checked.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
