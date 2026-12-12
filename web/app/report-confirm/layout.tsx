import type { Metadata } from "next";

// The client's tab and any link preview name no product and are never indexed.
export const metadata: Metadata = {
  title: { absolute: "Service report" },
  description: "Read and confirm a service report.",
  robots: { index: false, follow: false },
};

export default function ReportConfirmLayout({ children }: LayoutProps<"/report-confirm">) {
  return children;
}
