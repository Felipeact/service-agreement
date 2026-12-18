import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import "./redesign.css";
import { MotionRoot } from "@/components/motion/motion-root";
import { SiteAgent } from "@/components/site/agent/site-agent";
import { MATERIAL_SYMBOLS_HREF } from "@/lib/material-icons";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

/** The redesign's mono eyebrows and numbers (app/redesign.css). */
const mono = JetBrains_Mono({
  variable: "--font-rd-mono",
  subsets: ["latin"],
});

const description = "Recurring service agreements for trade contractors, from the customer's list to signature.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_BASE_URL?.trim() || "http://localhost:3000"),
  openGraph: { siteName: "Service Pacts", type: "website", locale: "en_CA", title: "Service Pacts", description },
  twitter: { card: "summary_large_image", title: "Service Pacts", description },
  title: {
    template: "%s · Service Pacts",
    default: "Service Pacts",
  },
  description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <head>
        {/* The icon stylesheet and its font file come from Google: open both connections before the stylesheet is parsed. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* The mockup pages' icon font, subset to the icons they use (lib/material-icons.ts). */}
        <link rel="stylesheet" href={MATERIAL_SYMBOLS_HREF} />
      </head>
      <body className="min-h-dvh">
        <MotionRoot>{children}</MotionRoot>
        <Suspense fallback={null}>
          <SiteAgent />
        </Suspense>
      </body>
    </html>
  );
}
