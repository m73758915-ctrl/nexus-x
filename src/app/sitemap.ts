import type { MetadataRoute } from "next";
import { sections } from "@/lib/sections";
import { tools } from "@/lib/tools/registry";
import { siteUrl } from "@/lib/site/url";

/**
 * Every page a visitor can actually open: the home page, the platform
 * sections, the tools index and one entry per tool. Both lists are the same
 * data the sidebar and the tools page render, so a new tool appears here the
 * day it ships. `/share` is left out on purpose: it renders a payload from the
 * query string, so there is nothing stable for a crawler to index.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const lastModified = new Date();

  const paths = new Map<string, { priority: number; changeFrequency: "weekly" | "monthly" }>();
  paths.set("/", { priority: 1, changeFrequency: "weekly" });
  paths.set("/account", { priority: 0.4, changeFrequency: "monthly" });
  for (const section of sections) {
    if (section.href === "/") continue;
    paths.set(section.href, { priority: 0.8, changeFrequency: "weekly" });
  }
  for (const tool of tools) {
    paths.set(`/tools/${tool.slug}`, { priority: 0.7, changeFrequency: "monthly" });
  }

  return [...paths.entries()].map(([path, meta]) => ({
    url: `${base}${path === "/" ? "" : path}`,
    lastModified,
    changeFrequency: meta.changeFrequency,
    priority: meta.priority,
  }));
}
