import type { Metadata, Viewport } from "next";
import { StudioController } from "./components/StudioController";
import "./fonts.css";
import "./globals.css";
import "./studio.css";

export const viewport: Viewport = {
  colorScheme: "dark",
  initialScale: 1,
  themeColor: "#04080B",
  viewportFit: "cover",
  width: "device-width",
};

const siteOrigin = "https://jaxonhu1024.github.io";
const title = "Jaxon Hu — AI Engineer";
const description = "I build AI agents and multimodal systems. Explore my work, background and contact details.";
const preview = {
  url: "/assets/studio-share.jpg",
  width: 1200,
  height: 630,
  alt: "Jaxon Hu, AI engineer. A studio overlooking a rainy city at night.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title,
  description,
  alternates: { canonical: "/" },
  icons: {
    apple: [{ type: "image/png", sizes: "180x180", url: "/apple-touch-icon.png" }],
    icon: "/favicon.png",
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
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Vinext 0.0.50 emits its own default viewport but does not serialize
            viewportFit from the metadata export. Keep this final override until
            the shim supports viewport-fit, then remove it with its contract test. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("jaxon.lang")==="zh-CN")document.documentElement.lang="zh-CN"}catch{}` }} />
      </head>
      <body>
        {children}
        <StudioController />
      </body>
    </html>
  );
}
