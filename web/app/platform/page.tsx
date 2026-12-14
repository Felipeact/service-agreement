import type { Metadata } from "next";
import { Content } from "./_components/content";

export const metadata: Metadata = {
  title: "Platform",
  description: "Everything a maintenance contract runs on: equipment import, pricing and schedule, customer review, e-signature, renewals, field reports and Ask AI.",
};

/** The platform overview (`/platform`). Public, static, no data: the content comes from the shared Platform catalog. */
export default function PlatformPage() {
  return <Content />;
}
