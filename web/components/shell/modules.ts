import type { NavItem, TechnicalNav } from "./nav-items";

/** A product inside the workspace, switched from the workspace card (like an app switcher). */
export type AppModule = {
  id: "service-pacts" | "field-reports";
  name: string;
  /** One line under the name in the switcher. */
  description: string;
  /** Where choosing the module lands. */
  href: string;
};

export const SERVICE_PACTS: AppModule = { id: "service-pacts", name: "Service Pacts", description: "Agreements, renewals and customers", href: "/pipeline" };
export const FIELD_REPORTS: AppModule = { id: "field-reports", name: "Field Reports", description: "Service reports from the job site", href: "/technical-reports" };

/** The module's own routes: everything under it belongs to it, so the sidebar and the card follow the page. */
const FIELD_REPORTS_PREFIX = "/technical-reports";

/** The modules this member can open: a technician has Field Reports alone; the others have Service Pacts, plus Field Reports when the company has it. */
export function availableModules(technical: TechnicalNav = { enabled: false, technicianOnly: false }): AppModule[] {
  if (technical.technicianOnly) return technical.enabled ? [FIELD_REPORTS] : [SERVICE_PACTS];
  return technical.enabled ? [SERVICE_PACTS, FIELD_REPORTS] : [SERVICE_PACTS];
}

/** The module the page belongs to. A route of a module the member does not have falls back to the first one they do. */
export function activeModule(pathname: string, available: AppModule[]): AppModule {
  const path = pathname.split("?")[0] ?? "";
  const inFieldReports = path === FIELD_REPORTS_PREFIX || path.startsWith(`${FIELD_REPORTS_PREFIX}/`);
  return (inFieldReports ? available.find((item) => item.id === "field-reports") : undefined) ?? available.find((item) => item.id === "service-pacts") ?? available[0] ?? SERVICE_PACTS;
}

/** What a role may do inside Field Reports; the pages and the database check again. */
export function fieldReportsAccess(role: string | undefined): { canCreate: boolean; canManage: boolean } {
  const canManage = role === "owner" || role === "admin";
  return { canManage, canCreate: canManage || role === "technician" };
}

/** The sidebar of Field Reports. "All reports" is current on the list and on a report, but not on the pages that have their own item. */
export function fieldReportsNav(access: { canCreate: boolean; canManage: boolean }): NavItem[] {
  return [
    { label: "All reports", href: "/technical-reports", icon: "file", except: ["/technical-reports/new", "/technical-reports/assistant", "/technical-reports/webhook", "/technical-reports/retention", "/technical-reports/me"] },
    ...(access.canCreate ? [{ label: "New report", href: "/technical-reports/new", icon: "template", also: ["/technical-reports/assistant"] } satisfies NavItem] : []),
    ...(access.canManage
      ? [
          { label: "Webhook", href: "/technical-reports/webhook", icon: "upload" } satisfies NavItem,
          { label: "Data retention", href: "/technical-reports/retention", icon: "clock" } satisfies NavItem,
        ]
      : []),
  ];
}
