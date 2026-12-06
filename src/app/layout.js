import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/react";
import localFont from "next/font/local";
import ToastProvider from "./components/ui/ToastProvider";

const monocraft = localFont({
  src: "../../public/fonts/Monocraft.otf",
  display: "swap",
  variable: "--font-pixel",
});

const SITE_URL = "https://pomo-pixel.vercel.app";
const PREVIEW_IMAGE = `${SITE_URL}/preview/preview.png`;
const TITLE =
  "Pomo Pixel – Aesthetic Pomodoro Timer with Lofi Music & Focus Stats";
const DESCRIPTION =
  "Minimalist aesthetic pomodoro timer with lofi music, focus statistics, and distraction-free UI. Built for deep work and productivity.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords:
    "pomodoro timer, aesthetic pomodoro, lofi focus timer, productivity timer, focus music, study timer",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  alternates: { canonical: SITE_URL },
  manifest: "/manifest.json",
  icons: {
    icon: { url: "/favicon.svg", type: "image/svg+xml" },
    apple: "/preview/preview.png",
  },
  appleWebApp: { capable: true, title: "Pomo Pixel" },
  openGraph: {
    type: "website",
    siteName: "Pomo Pixel",
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    images: [
      {
        url: PREVIEW_IMAGE,
        width: 1920,
        height: 1200,
        alt: "Pomo Pixel preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: PREVIEW_IMAGE, alt: "Pomo Pixel preview" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0b1f", // sama dengan --warna-latar di globals.css
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Pomo Pixel",
  url: SITE_URL,
  applicationCategory: "ProductivityApplication",
  operatingSystem: "Web",
  description: DESCRIPTION,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${monocraft.variable} font-mono antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <ToastProvider>{children}</ToastProvider>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
