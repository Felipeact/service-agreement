import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { SECURITY } from "@/components/site/legal-copy";

export const metadata: Metadata = { title: "Security and data location" };

/**
 * Only what the repo shows. The hosting region is NOT stated until it is verified (p0-launch-fixes open question 1);
 * `legal-pages.test.ts` fails if a region name is added before then.
 */
export default function SecurityPage() {
  return <LegalPage {...SECURITY} />;
}
