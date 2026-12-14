import { SiteFooter } from "./sheet/blocks";
import { SiteHeader } from "./sheet/header";

/** The public header and footer for pages that draw their own body (register, the 404). Same as every other public page. */
export function MockupHeader() {
  return <SiteHeader />;
}

export function MockupFooter() {
  return <SiteFooter />;
}
