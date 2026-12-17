import type { Metadata } from "next";
import { OfflineInterview } from "./_components/content";

export const metadata: Metadata = { title: "Pacts offline", robots: { index: false, follow: false } };

/**
 * Pacts with no signal (SP-8). The Field Reports app's service worker keeps a copy of this page and serves it when a report page cannot
 * load. It carries no data of any company or person, so it is public and static: the answers it records stay on the phone, and only a
 * signed-in technician can turn them into a report once signal returns (`/technical-reports/assistant`).
 */
export default function OfflineInterviewPage() {
  return (
    <main className="min-h-dvh bg-ground px-3 py-4 sm:py-8">
      <OfflineInterview />
    </main>
  );
}
