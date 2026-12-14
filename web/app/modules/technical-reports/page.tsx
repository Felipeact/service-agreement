import type { Metadata } from "next";
import { Content } from "./_components/content";

export const metadata: Metadata = {
  title: "Field Reports",
  description: "Service reports a technician writes or talks through on a phone, signed on site or confirmed from a link, and exported as data. An add-on to Service Pacts or on its own.",
};

/** The Field Reports module (named Field Reports by the owner, 2026-12-14); its address stays /modules/technical-reports. */
export default function FieldReportsPage() {
  return <Content />;
}
