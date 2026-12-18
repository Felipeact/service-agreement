"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clearAllDrafts } from "@/lib/offline-draft";
import { clearInterview } from "@/lib/offline-interview-store";
import { initialsOf } from "@/lib/initials";
import { DEFAULT_ITEM_WORDS, type ItemWords } from "@/domain/org-settings";
import type { PlanQuotaFigure } from "@/components/shell/plan-quota";
import type { AppModule } from "@/components/shell/modules";
import { AppIcon, type AppIconName } from "./app-icons";

export type SideItem = { label: string; href: string; icon: AppIconName; except?: string[]; also?: string[] };

/** Service Pacts' menu and its foot, in the approved mockup's order (docs/redesign-mockup/app.js, SP_NAV and SP_FOOT). */
export function servicePactsNav(words: ItemWords = DEFAULT_ITEM_WORDS, reports = false): SideItem[] {
  return [
    { label: "Pipeline", href: "/pipeline", icon: "pipeline" },
    { label: "Agreements", href: "/agreements", icon: "document" },
    { label: "Templates", href: "/templates", icon: "template" },
    { label: "Customers", href: "/customers", icon: "people" },
    { label: `Sites & ${words.plural}`, href: "/sites", icon: "pin" },
    { label: "Imports", href: "/imports", icon: "upload" },
    ...(reports ? [{ label: "Reports", href: "/reports", icon: "trend" } satisfies SideItem] : []),
  ];
}

export function servicePactsFoot(canManageBilling: boolean): SideItem[] {
  return [
    { label: "Settings", href: "/settings", icon: "gear", except: ["/settings/billing"] },
    { label: "Members", href: "/members", icon: "people" },
    ...(canManageBilling ? [{ label: "Billing", href: "/settings/billing", icon: "card" } satisfies SideItem] : []),
  ];
}

const FR = "/technical-reports";

/** Field Reports' menu and its foot (mockup FR_NAV and FR_FOOT). What a member sees follows what they may do. */
export function fieldReportsMenu(access: { canCreate: boolean; canManage: boolean }): SideItem[] {
  return [
    { label: "Reports", href: FR, icon: "list", except: [`${FR}/new`, `${FR}/assistant`, `${FR}/webhook`, `${FR}/retention`, `${FR}/me`] },
    ...(access.canCreate
      ? ([
          { label: "New report", href: `${FR}/new`, icon: "plus" },
          { label: "Hands free", href: `${FR}/assistant`, icon: "mic" },
        ] satisfies SideItem[])
      : []),
    { label: "Me", href: `${FR}/me`, icon: "user" },
  ];
}

export function fieldReportsFoot(access: { canManage: boolean }): SideItem[] {
  return access.canManage
    ? [
        { label: "Webhook", href: `${FR}/webhook`, icon: "hook" },
        { label: "Data retention", href: `${FR}/retention`, icon: "clock" },
      ]
    : [];
}

export function isCurrent(item: SideItem, pathname: string): boolean {
  const path = pathname.split("?")[0];
  const under = (other: string) => path === other || path.startsWith(`${other}/`);
  if ((item.also ?? []).some(under)) return true;
  if ((item.except ?? []).some(under)) return false;
  return under(item.href);
}

/** The workspace mark: the company's initials on the site gradient. */
const companyInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("") || initialsOf(name);

type AppSideProps = {
  orgName: string;
  planName?: string;
  modules: AppModule[];
  current: AppModule;
  items: SideItem[];
  foot: SideItem[];
  plan?: PlanQuotaFigure | null;
  counts?: Record<string, number>;
  signOut: () => Promise<void>;
  onNavigate?: () => void;
};

/**
 * The sidebar from the approved mockup: the workspace card, the Service Pacts / Field Reports switch, the module's menu, and
 * at the bottom the live-agreement quota (Service Pacts), the foot links and Sign out. The same content fills the phone drawer.
 */
export function AppSide({ orgName, planName, modules, current, items, foot, plan, counts = {}, signOut, onNavigate }: AppSideProps) {
  const pathname = usePathname() ?? "/";
  const link = (item: SideItem) => {
    const count = counts[item.href];
    return (
      <Link
        key={item.href}
        className="it"
        href={item.href}
        aria-current={isCurrent(item, pathname) ? "page" : undefined}
        aria-label={count === undefined ? undefined : `${item.label}, ${count}`}
        onClick={onNavigate}
      >
        <AppIcon name={item.icon} />
        {item.label}
        {count !== undefined && (
          <span aria-hidden="true" style={{ marginLeft: "auto", fontSize: "12px", fontWeight: 600, color: "var(--ink3)" }}>
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    );
  };
  const share = plan && plan.limit > 0 ? Math.min(1, plan.used / plan.limit) : 0;
  return (
    <>
      <div className="ws">
        <span className="mark" aria-hidden="true">
          {companyInitials(orgName)}
        </span>
        <div>
          <b>{orgName}</b>
          {planName && <small>{planName} plan</small>}
        </div>
      </div>
      {modules.length > 1 && (
        <div className="mods">
          {modules.map((module) => (
            <Link key={module.id} href={module.href} className={module.id === current.id ? "on" : ""} aria-current={module.id === current.id ? "true" : undefined} onClick={onNavigate}>
              {module.name}
            </Link>
          ))}
        </div>
      )}
      {items.map(link)}
      <div className="bottom">
        {current.id === "service-pacts" && plan && (
          <div className="quota">
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Live agreements</span>
              <b>
                {plan.used} / {plan.limit}
              </b>
            </div>
            <div className="bar" role="meter" aria-label="Live agreements used" aria-valuemin={0} aria-valuemax={plan.limit} aria-valuenow={plan.used}>
              <i className="grow-x" style={{ width: `${Math.round(share * 100)}%` }} />
            </div>
          </div>
        )}
        {foot.map(link)}
        <form
          action={signOut}
          onSubmit={() => {
            clearAllDrafts(window.localStorage);
            void clearInterview();
          }}
        >
          <button type="submit" className="it">
            <AppIcon name="user" />
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}
