import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { PRIVACY } from "@/components/site/legal-copy";

export const metadata: Metadata = { title: "Privacy policy" };

/** Starter policy. A lawyer has not reviewed it; the notice on the page says so. */
export default function PrivacyPage() {
  return <LegalPage {...PRIVACY} />;
}
