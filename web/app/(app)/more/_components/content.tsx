"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppIcon } from "@/components/redesign/app-icons";
import type { SideItem } from "@/components/redesign/app-side";
import { roleLabel } from "@/components/shell/sidebar-account";
import { useShellMenu } from "@/components/shell/shell-menu";
import { initialsOf } from "@/lib/initials";
import { clearAllDrafts } from "@/lib/offline-draft";
import { clearInterview } from "@/lib/offline-interview-store";

/** The tab bar already reaches these, so More leaves them out. */
const ON_TAB_BAR = new Set(["/pipeline", "/agreements", "/customers"]);

const ROW = "flex min-h-[56px] items-center gap-3 px-4 py-2.5 text-ink transition-[background-color,transform] duration-100 active:scale-[0.985] active:bg-[#f3f4f6] motion-reduce:transition-none";
const GROUP = "overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgba(3,7,18,.06)] [&>*+*]:bg-[linear-gradient(rgba(3,7,18,.08),rgba(3,7,18,.08))] [&>*+*]:bg-[length:calc(100%-60px)_1px] [&>*+*]:bg-[position:60px_0] [&>*+*]:bg-no-repeat";
const CAPTION = "px-5 pt-5 pb-2 text-[13px] font-semibold text-[#4b5563]";

function Row({ item }: { item: SideItem }) {
  return (
    <Link href={item.href} transitionTypes={["nav-forward"]} className={ROW}>
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[#f3f4f6] text-ink">
        <AppIcon name={item.icon} width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[16px] font-medium">{item.label}</span>
      <ChevronRight aria-hidden="true" className="size-4 text-[#9ca3af]" strokeWidth={2.4} />
    </Link>
  );
}

/**
 * The More tab on a phone or tablet (SP-22, approved mockup): who is signed in, then the places the tab bar does not reach, grouped as
 * on the sidebar (Work: Templates, Sites, Imports, Reports; Workspace: Settings, Members, Billing), the other app, and Sign out.
 * On a computer the sidebar already lists all of these, so the page is only linked from the tab bar.
 */
export function MoreScreen() {
  const menu = useShellMenu();
  if (!menu) return null;
  const work = menu.items.filter((item) => !ON_TAB_BAR.has(item.href));
  const apps = menu.modules.filter((module) => module.id !== menu.current.id);
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col">
      <h1 className="sr-only">More</h1>
      <div className={GROUP}>
        <Link href="/settings" className={ROW}>
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-radiant text-[15px] font-bold text-ink">
            {initialsOf(menu.orgName)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[16px] font-semibold">{menu.orgName}</span>
            <span className="truncate text-[14px] text-[#4b5563]">{`${menu.email} · ${roleLabel(menu.role) ?? "Member"}`}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 text-[#9ca3af]" strokeWidth={2.4} />
        </Link>
      </div>
      {work.length > 0 && (
        <>
          <h2 className={CAPTION}>Work</h2>
          <nav aria-label="Work" className={GROUP}>
            {work.map((item) => (
              <Row key={item.href} item={item} />
            ))}
          </nav>
        </>
      )}
      {menu.foot.length > 0 && (
        <>
          <h2 className={CAPTION}>Workspace</h2>
          <nav aria-label="Workspace" className={GROUP}>
            {menu.foot.map((item) => (
              <Row key={item.href} item={item} />
            ))}
          </nav>
        </>
      )}
      {apps.length > 0 && (
        <>
          <h2 className={CAPTION}>Apps</h2>
          <nav aria-label="Apps" className={GROUP}>
            {apps.map((module) => (
              <Link key={module.id} href={module.href} transitionTypes={["nav-up"]} className={ROW}>
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-ink text-white">
                  <AppIcon name="document" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[16px] font-medium">{module.name}</span>
                  <span className="truncate text-[13px] text-[#4b5563]">{module.description}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 text-[#9ca3af]" strokeWidth={2.4} />
              </Link>
            ))}
          </nav>
        </>
      )}
      <form
        action={menu.signOut}
        onSubmit={() => {
          clearAllDrafts(window.localStorage);
          void clearInterview();
        }}
        className={`${GROUP} mt-5`}
      >
        <button type="submit" className={`${ROW} w-full justify-center text-[16px] font-semibold text-[#be123c]`}>
          Sign out
        </button>
      </form>
    </div>
  );
}
