import type { MetadataRoute } from "next";

/** Where the installed app is served from, and what it looks like while it opens. One place, so the route, the layout and the tests agree. */
export const PWA = {
  manifestPath: "/field-reports.webmanifest",
  serviceWorkerPath: "/sw.js",
  offlinePath: "/offline.html",
  /** The app's ground, so the splash screen and the status bar blend into the first screen. */
  background: "#f6f8fe",
  theme: "#f6f8fe",
} as const;

/**
 * The installable app for technicians: Field Reports on the home screen. It opens on the reports list (sign-in first when the session
 * has ended), and a long press offers New report and Hands free. Owners and admins who install it get the same entry to Field Reports.
 */
export function fieldReportsManifest(): MetadataRoute.Manifest {
  return {
    id: "/technical-reports",
    name: "Field Reports by Service Pacts",
    short_name: "Field Reports",
    description: "Service reports from the job site: talk or type it, signed on site.",
    start_url: "/technical-reports?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: PWA.background,
    theme_color: PWA.theme,
    categories: ["business", "productivity"],
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New report", short_name: "New report", url: "/technical-reports/new", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Hands free report", short_name: "Hands free", url: "/technical-reports/assistant?mode=hands-free", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
