import type { IconName } from "@/components/ui/icons";
import type { ItemWords } from "@/domain/org-settings";

export type NavItem = {
  label: string;
  /** Absent while the page does not exist yet; the item renders disabled. */
  href?: string;
  icon: IconName;
  /** Pages under this item that belong to a sibling item instead, so only the sibling is current there. */
  except?: string[];
  /** Other pages that count as this item, e.g. the assistant under New report. */
  also?: string[];
};

export const MAIN_NAV: NavItem[] = [
  { label: "Pipeline", href: "/pipeline", icon: "pipeline" },
  { label: "Agreements", href: "/agreements", icon: "document" },
  { label: "Templates", href: "/templates", icon: "template" },
  { label: "Customers", href: "/customers", icon: "people" },
  { label: "Sites & equipment", href: "/sites", icon: "pin" },
  { label: "Imports", href: "/imports", icon: "upload" },
];

export const REPORTS_NAV: NavItem = { label: "Reports", href: "/reports", icon: "trend" };

/** Which technical-reports modes the shell shows: the module in the switcher, or for a technician that module alone. */
export type TechnicalNav = { enabled: boolean; technicianOnly: boolean };

/** The Service Pacts nav with the Sites link named after the org's item ("Sites & stations"). Reports follows Imports for a member who may read them (reporting). Field Reports has its own nav (modules.ts). */
export const mainNav = (words: ItemWords, reports = false): NavItem[] => [
  ...MAIN_NAV.map((item) => (item.href === "/sites" ? { ...item, label: `Sites & ${words.plural}` } : item)),
  ...(reports ? [REPORTS_NAV] : []),
];

export const FOOTER_NAV: NavItem[] = [
  { label: "Settings", href: "/settings", icon: "gear" },
  { label: "Members", href: "/members", icon: "people" },
];
