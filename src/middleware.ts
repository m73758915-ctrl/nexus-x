import { NextRequest, NextResponse } from "next/server";

/**
 * Content-Security-Policy with a fresh nonce per request.
 *
 * Why a nonce: Next.js renders its hydration payload as inline <script> tags,
 * and the layout has one inline script of its own (the theme/language
 * bootstrap). A policy with `'unsafe-inline'` would allow any injected inline
 * script; a nonce lets exactly the scripts this response rendered run and
 * nothing else. Next.js reads the nonce from this header and stamps it onto
 * the script tags it emits; `src/app/layout.tsx` reads the same value from the
 * request header for its own script.
 *
 * The app is same-origin: no CDN, no external fonts (they are self-hosted by
 * next/font), and page-view measurement is served from this origin by the host.
 * The one exception is the account: sign-in, tokens and one document per person
 * live in the project's own Firebase, so those hosts are named explicitly in
 * `connect-src` and nothing else is. `script-src 'self'` still blocks a script
 * from another origin, and no request can carry data anywhere unnamed.
 *
 * Known cost: a nonce must be unique per response, so pages render per request
 * instead of being served as prebuilt static files.
 */
const isDev = process.env.NODE_ENV !== "production";

/**
 * Nothing on the site uses these browser APIs, so they are refused outright.
 * The camera is the single exception, and only on the study room's own page:
 * that section offers an optional presence camera, off unless the person turns
 * it on. Every other route keeps `camera=()` exactly as before, and the
 * microphone is refused everywhere.
 */
function buildPermissionsPolicy(pathname: string): string {
  const camera = pathname === "/khulwa" || pathname.startsWith("/khulwa/") ? "camera=(self)" : "camera=()";
  return [
    "accelerometer=()",
    "bluetooth=()",
    camera,
    "display-capture=()",
    "geolocation=()",
    "gyroscope=()",
    "hid=()",
    "magnetometer=()",
    "microphone=()",
    "midi=()",
    "payment=()",
    "serial=()",
    "usb=()",
    "interest-cohort=()",
  ].join(", ");
}

/**
 * The account's two services, named: Firebase Authentication (sign-in, tokens)
 * and Cloud Firestore (one document per person). Both are the project's own;
 * the site talks to no other origin.
 */
const FIREBASE_ORIGINS = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
  "https://firestore.googleapis.com",
  "https://www.googleapis.com",
].join(" ");

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are how React and framer-motion animate.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    // Development needs the HMR websocket; production talks only to itself
    // and to the account's own Firebase project.
    `connect-src 'self' ${FIREBASE_ORIGINS}${isDev ? " ws: wss:" : ""}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function middleware(request: NextRequest) {
  const nonce = newNonce();
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Permissions-Policy", buildPermissionsPolicy(request.nextUrl.pathname));
  return response;
}

export const config = {
  // Static assets need no policy and no per-request work.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|sw.js|python-runtime/).*)"],
};
