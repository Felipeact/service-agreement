/**
 * The installed Field Reports app on a phone or tablet (SP-10): which screen the technician is on, what its top bar says, where its
 * back arrow goes and whether the bottom tab bar shows. Pure, so it is tested without a browser. Desktop keeps the sidebar shell.
 */

/** The tab bar's items: the reports list, the New report button in the middle, and the technician's own sheet. */
export type FieldTab = "reports" | "new" | "me";

export type FieldScreen = {
  /** The short title in the top bar. Tab screens show the company instead, under the page's own large title. */
  title: string;
  /** Where the back arrow goes; null on the screens the tab bar reaches. */
  back: { href: string; label: string } | null;
  /** The tab that is current, if any. */
  tab: FieldTab | null;
  /** The tab bar shows on the screens it reaches, and steps aside for full-screen work: a report, the editor, the assistant. */
  showTabs: boolean;
};

const ROOT = "/technical-reports";
const REPORT_ID = /^\/technical-reports\/[0-9a-f-]{36}$/i;

/** The screen for a Field Reports path. `by` is the New report page's `?by=` (typing opens the form). */
export function fieldScreen(pathname: string, by: string | null = null): FieldScreen {
  const path = pathname.split("?")[0]!.replace(/\/+$/, "") || "/";
  const toList = { href: ROOT, label: "Reports" };
  if (path === ROOT) return { title: "Reports", back: null, tab: "reports", showTabs: true };
  if (path === `${ROOT}/new`) {
    return by === "typing"
      ? { title: "New report", back: { href: `${ROOT}/new`, label: "New report" }, tab: null, showTabs: false }
      : { title: "New report", back: null, tab: "new", showTabs: true };
  }
  if (path === `${ROOT}/assistant`) return { title: "Pacts", back: toList, tab: null, showTabs: false };
  if (path === `${ROOT}/webhook`) return { title: "Webhook", back: toList, tab: null, showTabs: true };
  if (path === `${ROOT}/retention`) return { title: "Data retention", back: toList, tab: null, showTabs: true };
  if (REPORT_ID.test(path)) return { title: "Report", back: toList, tab: null, showTabs: false };
  return { title: "Field Reports", back: toList, tab: null, showTabs: true };
}

/** The visible area is more than a quarter shorter than the screen with no keyboard: the tab bar steps aside so the field stays in view. */
export function isKeyboardOpen(visibleHeight: number, fullHeight: number): boolean {
  return fullHeight > 0 && visibleHeight < fullHeight * 0.75;
}
