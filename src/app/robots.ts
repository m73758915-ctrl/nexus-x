import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site/url";

/**
 * Everything is crawlable except the API routes, which answer only a browser
 * on this site and have nothing to index, and the share viewer, which renders
 * whatever the query string carries.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/share", "/offline"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
