import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NEXUS X — Everything You Need. One Universe.",
    short_name: "NEXUS X",
    description:
      "منصة إنتاجية رقمية: أدوات نصوص وحاسبات ومحوّلات تعمل داخل متصفحك، بالعربية والإنجليزية.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#05060f",
    theme_color: "#05060f",
    lang: "ar",
    dir: "rtl",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
