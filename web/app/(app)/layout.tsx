import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { PWA } from "@/lib/pwa/manifest";
import { MemberGate } from "./member-gate";

/** The signed-in app can be installed: Field Reports on a technician's home screen (lib/pwa/manifest.ts). */
export const metadata: Metadata = {
  manifest: PWA.manifestPath,
  appleWebApp: { capable: true, title: "Field Reports", statusBarStyle: "default" },
};

/** `viewport-fit=cover` lets the installed app use the whole screen; the shell pads itself clear of the notch and the home indicator (SP-10). */
export const viewport: Viewport = { themeColor: PWA.theme, viewportFit: "cover" };

/** The session is read at request time, so the gate streams in behind Suspense (door 6). */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="min-h-dvh" />}>
      <MemberGate>{children}</MemberGate>
    </Suspense>
  );
}
