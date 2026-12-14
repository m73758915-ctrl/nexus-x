import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Arabic first, like the page title; English stays as the alternate name.
    name: "NEXUS X — كون الإنتاجية الرقمية",
    short_name: "NEXUS X",
    description:
      "منصة إنتاجية رقمية: أدوات نصوص وحاسبات ومحوّلات تعمل داخل متصفحك، بالعربية والإنجليزية.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#05060f",
    theme_color: "#05060f",
    lang: "ar",
    dir: "rtl",
    categories: ["productivity", "utilities"],
    shortcuts: [
      { name: "Tools", short_name: "Tools", url: "/tools" },
      { name: "Academy", short_name: "Academy", url: "/academy" },
      { name: "Daily Life", short_name: "Life", url: "/life" },
      { name: "Weekly Study Timetable", short_name: "Timetable", url: "/tools/study-timetable" },
    ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
