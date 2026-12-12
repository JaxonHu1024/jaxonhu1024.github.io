import type { Metadata, Viewport } from "next";
import { HeroInteractionController } from "./components/HeroInteractionController";
import { SiteTracingBeam } from "./components/SiteTracingBeam";
import "./fonts.css";
import "./globals.css";
import "./scroll-performance.css";

export const viewport: Viewport = {
  colorScheme: "dark",
  initialScale: 1,
  themeColor: "#05070B",
  viewportFit: "cover",
  width: "device-width",
};

const siteOrigin = "https://jaxonhu1024.github.io";
const title = "Jaxon Hu — AI Engineer & Traveler";
const description = "Follow Jaxon Hu’s travels from Nanjing to Singapore and beyond, and explore his work on AI agents, multimodal systems and sensing.";
const preview = {
  url: "/assets/jaxon-signal-og.png",
  width: 1200,
  height: 630,
  alt: "Jaxon Hu, AI engineer and traveler, looking out to sea at dusk",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title,
  description,
  alternates: { canonical: "/" },
  icons: {
    apple: [{ type: "image/png", sizes: "180x180", url: "/apple-touch-icon.png" }],
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  robots: { index: true, follow: true },
  openGraph: {
    title,
    description,
    images: [preview],
    type: "website",
    url: siteOrigin,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [preview],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {/* Vinext 0.0.50 emits its own default viewport but does not serialize
            viewportFit from the metadata export. Keep this final override until
            the shim supports viewport-fit, then remove it with its contract test. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
      </head>
      <body>
        <HeroInteractionController />
        <SiteTracingBeam />
        {children}
      </body>
    </html>
  );
}
