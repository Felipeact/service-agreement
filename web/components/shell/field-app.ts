/**
 * The installed Field Reports app on a phone or tablet (SP-10): which screen the technician is on, what its top bar says, where its
 * back arrow goes and whether the bottom tab bar shows. Pure, so it is tested without a browser. Desktop keeps the sidebar shell.
 */

/** The tab bar's items: the reports list, the New report button in the middle, and the technician's own Me screen. */
export type FieldTab = "reports" | "new" | "me";

export type FieldScreen = {
  /** The title in the top bar: large on the screens the tab bar reaches, short beside the back arrow elsewhere. */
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

/**
 * The screen for a Field Reports path. `by` is the New report page's `?by=` (typing opens the form); `view` is a draft's `?view=`
 * (edit or send), which opens on its own screen on a phone and goes back to the draft's summary.
 */
export function fieldScreen(pathname: string, by: string | null = null, view: string | null = null): FieldScreen {
  const path = pathname.split("?")[0]!.replace(/\/+$/, "") || "/";
  const toList = { href: ROOT, label: "Reports" };
  const toMe = { href: `${ROOT}/me`, label: "Me" };
  if (path === ROOT) return { title: "Reports", back: null, tab: "reports", showTabs: true };
  if (path === `${ROOT}/new`) {
    return by === "typing"
      ? { title: "New report", back: { href: `${ROOT}/new`, label: "New report" }, tab: null, showTabs: false }
      : { title: "New report", back: null, tab: "new", showTabs: true };
  }
  if (path === `${ROOT}/me`) return { title: "Me", back: null, tab: "me", showTabs: true };
  if (path === `${ROOT}/me/microphone`) return { title: "Microphone and glasses", back: toMe, tab: null, showTabs: true };
  if (path === `${ROOT}/me/help`) return { title: "Help", back: toMe, tab: null, showTabs: true };
  if (path === `${ROOT}/assistant`) return { title: "Pacts", back: toList, tab: null, showTabs: false };
  if (path === `${ROOT}/webhook`) return { title: "Webhook", back: toMe, tab: null, showTabs: true };
  if (path === `${ROOT}/retention`) return { title: "Data retention", back: toMe, tab: null, showTabs: true };
  if (REPORT_ID.test(path)) {
    const toReport = { href: path, label: "Report" };
    if (view === "edit") return { title: "Edit report", back: toReport, tab: null, showTabs: false };
    if (view === "send") return { title: "Finish report", back: toReport, tab: null, showTabs: false };
    return { title: "Report", back: toList, tab: null, showTabs: false };
  }
  return { title: "Field Reports", back: toList, tab: null, showTabs: true };
}

/** The visible area is more than a quarter shorter than the screen with no keyboard: the tab bar steps aside so the field stays in view. */
export function isKeyboardOpen(visibleHeight: number, fullHeight: number): boolean {
  return fullHeight > 0 && visibleHeight < fullHeight * 0.75;
}
