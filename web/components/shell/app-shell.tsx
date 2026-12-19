"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AppIcon } from "@/components/redesign/app-icons";
import { AppSide, fieldReportsFoot, fieldReportsMenu, servicePactsFoot, servicePactsNav } from "@/components/redesign/app-side";
import type { ItemWords } from "@/domain/org-settings";
import { activeModule, availableModules, fieldReportsAccess } from "./modules";
import { fieldScreen } from "./field-app";
import { ItemWordsProvider } from "./item-words";
import type { TechnicalNav } from "./nav-items";
import type { PlanQuotaFigure } from "./plan-quota";
import { UserMenu } from "./user-menu";
import { ServiceWorkerRegistrar } from "./install-app";

type AppShellProps = {
  children: ReactNode;
  /** The signed-in member's company, read through RLS. */
  orgName: string;
  email: string;
  signOut: () => Promise<void>;
  /** Agreements that need the estimator. The mockup's top bar has no bell; the Pipeline page shows the figure. */
  followUps?: number;
  /** Kept for the callers; the mockup puts New agreement in the page header (Pipeline, Agreements), not the top bar. */
  newAgreement?: ReactNode;
  /** The New report action: the tab bar's round + and the sidebar's New report link stand for it in the mockup. */
  newReport?: ReactNode;
  /** The Ask AI button and its panel (the server wires its actions). */
  askAi?: ReactNode;
  /** The org's item words, for the Sites link; the default when absent. */
  words?: ItemWords;
  /** The company's plan has ended: a banner says the workspace is read-only. `canRenew` is true for an owner or admin, who gets the link to Billing. */
  frozen?: { canRenew: boolean };
  /** The member may read Reports (owner, admin or estimator): the sidebar shows the link. */
  reports?: boolean;
  /** The company has the technical-reports module; a technician sees only that module. */
  technical?: TechnicalNav;
  /** The plan includes the API and the member is an owner or admin. */
  developerHref?: string;
  /** The member's role, for what the Field Reports menu offers and the account menu. */
  role?: string;
  /** The plan and how much of its live-agreement limit is used; absent when the org has no plan or the figure could not be read. */
  plan?: PlanQuotaFigure | null;
  /** A count per nav item `href`, shown at the item's right edge (open agreements beside Pipeline). */
  counts?: Record<string, number>;
};

/**
 * The signed-in app's frame from the approved redesign mockup (docs/redesign-mockup, `appShell`): the sidebar on the soft
 * ground, and the white panel with the top bar (search, Ask AI, the account avatar) holding the page. Below 1024px the sidebar
 * moves into a drawer behind the menu button, and Field Reports gets the floating tab bar.
 */
export function AppShell({ children, orgName, email, signOut, askAi, words, frozen, reports, technical, role, plan, counts, newReport }: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const searchParams = useSearchParams();
  const modules = availableModules(technical);
  const current = activeModule(pathname, modules);
  const isFieldReports = current.id === "field-reports";
  const screen = isFieldReports ? fieldScreen(pathname, searchParams.get("by"), searchParams.get("view")) : null;
  const access = fieldReportsAccess(role);
  const items = isFieldReports ? fieldReportsMenu(access) : servicePactsNav(words, reports);
  const foot = isFieldReports ? fieldReportsFoot(access) : servicePactsFoot(Boolean(plan?.canManage));
  const searchHref = isFieldReports ? "/technical-reports#report-search" : "/search";
  // The drawer belongs to the page it was opened on, so moving to another page closes it.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const isDrawerOpen = drawerOn === pathname;

  // Ctrl or Cmd + K opens search, as the top bar's ⌘K promises.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOn(null);
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        router.push(searchHref);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [router, searchHref]);

  const side = (onNavigate?: () => void) => (
    <AppSide orgName={orgName} planName={plan?.planName} modules={modules} current={current} items={items} foot={foot} plan={plan} counts={counts} signOut={signOut} onNavigate={onNavigate} />
  );

  return (
    <div className="rd" data-app-shell="" data-field-app={isFieldReports ? "" : undefined}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2.5 focus:text-white">
        Skip to main content
      </a>
      <ServiceWorkerRegistrar />
      <div className={`app ${isFieldReports ? "fr" : "sp"}`}>
        <aside id="app-sidebar" className="side" aria-label="App">
          {side()}
        </aside>
        <div className="main">
          <div className="panel">
            <div className="topbar">
              <button className="app-menu" type="button" aria-label="Open menu" aria-expanded={isDrawerOpen} aria-controls="app-drawer" onClick={() => setDrawerOn(pathname)}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
              <Link className="search" href={searchHref} aria-label="Search" aria-keyshortcuts="Control+K Meta+K">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <span className="st">{isFieldReports ? "Search reports by client, site or number" : "Search customers, sites, agreements"}</span>{" "}
                <span className="k" style={{ marginLeft: "auto", fontSize: "12px" }}>
                  ⌘K
                </span>
              </Link>
              <span className="sp" />
              {askAi}
              <UserMenu email={email} role={role} orgName={orgName} canManageBilling={Boolean(plan?.canManage)} signOut={signOut} />
            </div>
            {frozen && (
              <div role="status" className="frozen">
                <p>
                  Your plan has ended, so this workspace is read-only. Everything is still here.
                  {!frozen.canRenew && " Ask your owner to renew."}
                </p>
                {frozen.canRenew && <Link href="/settings/billing">Renew subscription</Link>}
              </div>
            )}
            <main id="main-content" tabIndex={-1} className="rd-live app-page">
              {words ? <ItemWordsProvider words={words}>{children}</ItemWordsProvider> : children}
            </main>
          </div>
        </div>
        {screen?.showTabs && (
          <nav className="tabbar" aria-label="Field Reports">
            <Link href="/technical-reports" aria-current={screen.tab === "reports" ? "page" : undefined}>
              <AppIcon name="list" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} />
              Reports
            </Link>
            {newReport ? (
              <Link className="plus" href="/technical-reports/new" aria-label="New report" aria-current={screen.tab === "new" ? "page" : undefined}>
                +
              </Link>
            ) : (
              <span aria-hidden="true" />
            )}
            <Link href="/technical-reports/me" aria-current={screen.tab === "me" ? "page" : undefined}>
              <AppIcon name="user" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} />
              Me
            </Link>
          </nav>
        )}
      </div>
      <div id="app-drawer" className={`drawer${isDrawerOpen ? " open" : ""}`} onClick={(event) => event.target === event.currentTarget && setDrawerOn(null)}>
        {isDrawerOpen && (
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu" style={{ maxHeight: "calc(100vh - 16px)", overflow: "auto", padding: "8px" }}>
            <div className="side" style={{ position: "static", height: "auto" }}>
              {side(() => setDrawerOn(null))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
