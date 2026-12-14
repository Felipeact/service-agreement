import type { Metadata } from "next";
import { Content } from "./_components/not-found-content";

export const metadata: Metadata = { title: "Page not found" };

/** The public 404, in the site's design. */
export default function NotFound() {
  return <Content />;
}
