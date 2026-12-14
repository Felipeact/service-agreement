import type { ReactNode } from "react";
import { SitePage } from "./sheet/blocks";

/** A public page with the site's header and footer around it, for pages that only bring their body. */
export function SiteShell({ children }: { children: ReactNode }) {
  return <SitePage>{children}</SitePage>;
}
