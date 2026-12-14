/**
 * The site's own public address, in one place.
 *
 * Sitemap, robots and the Open Graph tags all need absolute URLs. Set
 * NEXT_PUBLIC_SITE_URL to override; on Vercel the production domain is used;
 * the literal below is the deployment this project ships to today.
 */
const FALLBACK = "https://nexus-x-ruddy.vercel.app";

export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  return FALLBACK;
}
