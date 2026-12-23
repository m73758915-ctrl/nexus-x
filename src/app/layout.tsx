import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, IBM_Plex_Sans_Arabic } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import "./brand.css";
import { AppProviders } from "@/components/providers/app-providers";
import { AppShell } from "@/components/layout/app-shell";
import { ServiceWorkerRegistrar } from "@/components/providers/service-worker";
import { FloatingBroo } from "@/components/ai/floating-broo";
import { Analytics } from "@vercel/analytics/next";
import { siteUrl } from "@/lib/site/url";
import { toolCount } from "@/lib/site/counts";
import { arNumbered, counted, enNumbered } from "@/lib/i18n/plural";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/**
 * Arabic text only: the stack in globals.css puts Inter first, so Latin
 * glyphs already come from Inter and this family never needs its Latin
 * subset. Weights are the three the interface actually asks for (body,
 * medium labels, semibold headings); 300 and 700 were never used and each
 * one cost a file on every page.
 */
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-ar",
  display: "swap",
  preload: false,
});

/**
 * The site speaks Arabic first, so the title and the description are Arabic and
 * English is declared as the alternate locale. Both are built from the real
 * tool count, with the noun agreeing with it.
 */
const OG_DESCRIPTION_AR = `${arNumbered(toolCount, counted.toolsLive)} في مكان واحد: نصوص وJSON وBase64 وروابط ونسب مئوية وحاسبة علمية ومحوّل وحدات وفاحص كلمات مرور محلي.`;
const OG_DESCRIPTION_EN = `${enNumbered(toolCount, "working tool", "working tools")} in one calm place: text, JSON, Base64, URL, percentages, a scientific calculator, unit converters and a local password checker.`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "أُفُق — OFOQ",
    template: "%s · أُفُق",
  },
  description: OG_DESCRIPTION_AR,
  applicationName: "أُفُق",
  authors: [{ name: "MS12Broo" }],
  creator: "MS12Broo",
  publisher: "MS12Broo",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "أُفُق",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "أُفُق — OFOQ",
    url: siteUrl(),
    // The site is bilingual on one URL, so both locales are declared and the
    // card itself carries both languages.
    locale: "ar_AR",
    alternateLocale: ["en_US"],
    title: "أُفُق — OFOQ · Beyond Every Limit",
    description: OG_DESCRIPTION_AR,
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "أُفُق — OFOQ · Beyond Every Limit",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "أُفُق — OFOQ · Beyond Every Limit",
    description: OG_DESCRIPTION_AR,
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "أُفُق — OFOQ · Beyond Every Limit",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#04100d" },
    { media: "(prefers-color-scheme: light)", color: "#f6f3ea" },
  ],
};

/**
 * Applies the saved theme and language before first paint, so nothing flashes,
 * and marks the document `nx-lite` when the device says it would rather not
 * pay for motion or blur: little memory, few cores, Save-Data, or a 2G link.
 * The class is what globals.css keys the cheap rendering off, so the decision
 * costs no extra request and no framework work.
 */
const bootstrapScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('nexus-theme');var l=localStorage.getItem('nexus-lang');if(t==='light'){d.classList.remove('dark');d.style.colorScheme='light';}else{d.classList.add('dark');d.style.colorScheme='dark';}if(l==='en'){d.lang='en';d.dir='ltr';}else{d.lang='ar';d.dir='rtl';}d.dataset.lang=l==='en'?'en':'ar';var m=localStorage.getItem('nexus-motion');if(m==='off'||m==='reduced'){d.classList.add('nx-motion-'+m);d.dataset.motion=m;}var n=navigator,c=n.connection||{};var lite=(n.deviceMemory&&n.deviceMemory<=4)||(n.hardwareConcurrency&&n.hardwareConcurrency<=4)||c.saveData===true||/^(slow-2g|2g)$/.test(c.effectiveType||'');if(lite){d.classList.add('nx-lite');}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The middleware mints one nonce per response and the CSP only lets scripts
  // carrying it run, so the bootstrap below has to use that same value.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: bootstrapScript }} />
      </head>
      <body className={`${inter.variable} ${plexArabic.variable} antialiased`}>
        <AppProviders>
          <AppShell>{children}</AppShell>
          <FloatingBroo />
        </AppProviders>
        <ServiceWorkerRegistrar />
        <Analytics />
      </body>
    </html>
  );
}
