import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { TERMS } from "@/components/site/legal-copy";

export const metadata: Metadata = { title: "Terms of service" };

/** Starter terms. A lawyer has not reviewed them (QA report 2026-11-16, P0 item 4); the notice on the page says so. */
export default function TermsPage() {
  return <LegalPage {...TERMS} />;
}
