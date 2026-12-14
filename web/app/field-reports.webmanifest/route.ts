import { fieldReportsManifest } from "@/lib/pwa/manifest";

/**
 * The Field Reports app manifest. It is linked only from the signed-in pages (app/(app)/layout.tsx), so the public site does not offer
 * to install anything. It is public itself: browsers fetch a manifest without cookies.
 */
export function GET() {
  return new Response(JSON.stringify(fieldReportsManifest()), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
