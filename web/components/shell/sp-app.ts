import { DEFAULT_ITEM_WORDS, itemText, type ItemWords } from "@/domain/org-settings";

/**
 * Service Pacts as an app on a phone or tablet (SP-22, approved mockup): which screen the office is on, what its app bar says, where
 * its back arrow goes and whether the bottom tab bar shows. Pure, so it is tested without a browser. Desktop keeps the sidebar shell,
 * and Field Reports has its own screens (field-app.ts).
 */

/** The tab bar's items: Pipeline, Agreements, the round New agreement button in the middle, Customers and More. */
export type ServicePactsTab = "pipeline" | "agreements" | "customers" | "more";

export type ServicePactsScreen = {
  /** The title in the app bar: large on the tab screens, short beside the back arrow elsewhere. */
  title: string;
  /**
   * Where the back arrow goes; null on the tab screens. `fromHistory` marks a record that several screens open (an agreement opens
   * from Pipeline, Agreements or a customer): the arrow then goes back to the screen the person came from, when the app knows it.
   */
  back: { href: string; label: string; fromHistory?: boolean } | null;
  /** The tab that is current, if any. */
  tab: ServicePactsTab | null;
  /** The tab bar shows on the tab screens and the pages under More, and steps aside on a record and its forms. */
  showTabs: boolean;
};

/** The tab screens, by path. */
const TABS: Record<string, { tab: ServicePactsTab; title: string }> = {
  "/pipeline": { tab: "pipeline", title: "Pipeline" },
  "/agreements": { tab: "agreements", title: "Agreements" },
  "/customers": { tab: "customers", title: "Customers" },
  "/more": { tab: "more", title: "More" },
};

/** The pages More lists, by path: each opens with the tab bar and a back arrow to More. */
function moreLists(sitesLabel: string): Record<string, string> {
  return {
    "/templates": "Templates",
    "/sites": sitesLabel,
    "/imports": "Imports",
    "/reports": "Reports",
    "/settings": "Settings",
    "/members": "Members",
    "/settings/billing": "Billing",
    "/search": "Search",
  };
}

/** What one record of a list is called in the app bar; a piece of equipment takes the org's own word. */
const recordNames = (words: ItemWords): Record<string, string> => ({
  agreements: "Agreement",
  customers: "Customer",
  sites: "Site",
  templates: "Template",
  imports: "Import",
  contracts: "Contract",
  contacts: "Contact",
  assets: itemText("Equipment", words),
});

/** Where each list lives, for a record's back arrow when the app does not know where the person came from. */
const LIST: Record<string, { href: string; label: string }> = {
  agreements: { href: "/agreements", label: "Agreements" },
  customers: { href: "/customers", label: "Customers" },
  sites: { href: "/sites", label: "Sites" },
  templates: { href: "/templates", label: "Templates" },
  imports: { href: "/imports", label: "Imports" },
  contracts: { href: "/agreements", label: "Agreements" },
  contacts: { href: "/customers", label: "Customers" },
  assets: { href: "/sites", label: "Sites" },
};

/** The form a path's last step opens, for its app bar title. */
function formTitle(RECORD: Record<string, string>, last: string, parent: string | undefined): string | null {
  if (last === "edit") return parent ? `Edit ${RECORD[parent]?.toLowerCase() ?? "details"}` : "Edit";
  if (last === "new") return parent && RECORD[parent] ? `New ${RECORD[parent].toLowerCase()}` : "New";
  return null;
}

/**
 * The screen for a Service Pacts path. `words` are the org's item words, for the Sites list's name ("Sites & units") and a piece of
 * equipment's. Records and their forms hide the tab bar; the lists under More keep it, as in the approved mockup.
 */
export function servicePactsScreen(pathname: string, words: ItemWords = DEFAULT_ITEM_WORDS): ServicePactsScreen {
  const RECORD = recordNames(words);
  const sitesLabel = `Sites & ${words.plural}`;
  const path = pathname.split("?")[0]!.replace(/\/+$/, "") || "/";
  const tab = TABS[path];
  if (tab) return { title: tab.title, back: null, tab: tab.tab, showTabs: true };

  const toMore = { href: "/more", label: "More" };
  const listTitle = moreLists(sitesLabel)[path];
  if (listTitle) return { title: listTitle, back: toMore, tab: null, showTabs: true };

  const steps = path.split("/").filter(Boolean);
  const [root, id, ...rest] = steps;
  if (!root) return { title: "Service Pacts", back: { href: "/pipeline", label: "Pipeline" }, tab: null, showTabs: true };
  const list = LIST[root] ?? { href: "/more", label: "More" };

  // A list's own pages: /customers/new, /templates/new, /templates/contract and its preview.
  if (id && !RECORD[root]) return { title: "Service Pacts", back: toMore, tab: null, showTabs: true };
  if (id === "new") return { title: formTitle(RECORD, "new", root) ?? "New", back: list, tab: null, showTabs: false };
  if (root === "templates" && id === "contract") {
    return rest[0] === "preview"
      ? { title: "Preview", back: { href: "/templates/contract", label: "Contract wording" }, tab: null, showTabs: false }
      : { title: "Contract wording", back: list, tab: null, showTabs: false };
  }

  // A record: /agreements/<id>, /customers/<id>.
  if (id && rest.length === 0) return { title: RECORD[root] ?? "Service Pacts", back: { ...list, fromHistory: true }, tab: null, showTabs: false };

  // Something under a record: its forms (/customers/<id>/edit, /customers/<id>/sites/new) and pages (/sites/<id>/import).
  const recordHref = `/${root}/${id}`;
  const recordLabel = RECORD[root] ?? "Back";
  const last = rest[rest.length - 1]!;
  const parent = rest.length > 1 ? rest[rest.length - 2] : root;
  const title = formTitle(RECORD, last, parent) ?? (last === "import" ? "Import a list" : last === "preview" ? "Preview" : recordLabel);
  // An edit form of a record no list page holds (a contact, a piece of equipment) goes back to where it was opened.
  const isOrphan = root === "contacts" || root === "assets";
  return { title, back: isOrphan ? { ...list, fromHistory: true } : { href: recordHref, label: recordLabel }, tab: null, showTabs: false };
}
