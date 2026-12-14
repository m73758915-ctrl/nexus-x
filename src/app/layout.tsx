import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";
import { AppShell } from "@/components/layout/app-shell";
import { ServiceWorkerRegistrar } from "@/components/providers/service-worker";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-plex-ar",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "NEXUS X — كون الإنتاجية الرقمية",
    template: "%s · NEXUS X",
  },
  description:
    "NEXUS X — منصة إنتاجية رقمية: أدوات نصوص وحاسبات ومحوّلات تعمل داخل متصفحك، بالعربية والإنجليزية. Everything You Need. One Universe.",
  applicationName: "NEXUS X",
  authors: [{ name: "MS12Broo" }],
  creator: "MS12Broo",
  publisher: "MS12Broo",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "NEXUS X",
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
    title: "NEXUS X — Everything You Need. One Universe.",
    description:
      "Ten working tools in one calm place: text, JSON, Base64, URL, percentages, a scientific calculator, unit converters and a local password checker.",
    siteName: "NEXUS X",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#05060f" },
    { media: "(prefers-color-scheme: light)", color: "#f4f6fd" },
  ],
};

/** Applies the saved theme and language before first paint, so nothing flashes. */
const bootstrapScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('nexus-theme');var l=localStorage.getItem('nexus-lang');if(t==='light'){d.classList.remove('dark');d.style.colorScheme='light';}else{d.classList.add('dark');d.style.colorScheme='dark';}if(l==='en'){d.lang='en';d.dir='ltr';}else{d.lang='ar';d.dir='rtl';}d.dataset.lang=l==='en'?'en':'ar';}catch(e){}})();`;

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
        </AppProviders>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
