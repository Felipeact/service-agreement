"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleHelp, Mic, Smartphone, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { clearAllDrafts } from "@/lib/offline-draft";
import { clearInterview } from "@/lib/offline-interview-store";
import { clearSession } from "@/lib/assistant-session-store";
import { isInstalled, useInstallOffer } from "@/components/shell/install-app";

type Props = {
  name: string;
  email: string;
  /** "Technician · Northline Mechanical". */
  roleText: string;
  /** The other module, for an owner or admin who also works in Service Pacts. */
  otherModules: { id: string; name: string; href: string }[];
  /** Field Reports pages with no tab, for owners and admins (Webhook, Data retention). */
  officeLinks: { label: string; href: string }[];
  signOut: () => Promise<void>;
};

/** A row of the mockup's `.list-rows`, for a button or form row that the CSS does not draw by itself. */
const ROW = "flex min-h-[52px] w-full items-center justify-between gap-3 border-0 border-t border-[var(--line)] bg-transparent px-5 text-left [font-family:inherit] !text-[14px] text-[var(--ink)] hover:bg-[var(--soft)] cursor-pointer";

/** The small grey square before a row's label, as on a phone's settings screen. */
function RowIcon({ children }: { children: ReactNode }) {
  return <span aria-hidden="true" className="mr-3 inline-grid size-[30px] shrink-0 place-items-center rounded-lg bg-[var(--soft2)] text-[var(--ink)] [&_svg]:size-[18px]">{children}</span>;
}

function LinkRow({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link href={href} transitionTypes={["nav-forward"]}>
      <span className="flex items-center">
        <RowIcon>{icon}</RowIcon>
        {children}
      </span>
      <span aria-hidden="true" className="muted">
        ›
      </span>
    </Link>
  );
}

/**
 * The Me screen (SP-10, SP-21 approved mockup): a card with who is signed in, then grouped lists as on a phone's settings screen: on
 * the job, the office pages for owners and admins, and Sign out on its own.
 * Install on this phone opens in place: the browser's own install, the iPhone steps, or that it is already installed.
 */
export function MeScreen({ name, email, roleText, otherModules, officeLinks, signOut }: Props) {
  const install = useInstallOffer({ respectDismiss: false });
  const [isInstallOpen, setIsInstallOpen] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  useEffect(() => {
    // Whether the page runs as the installed app is only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsAppInstalled(isInstalled(window));
  }, []);

  const handleSignOut = () => {
    // A shared phone keeps no one's report: typed drafts, the conversation and answers recorded with no signal all go.
    clearAllDrafts(window.localStorage);
    clearSession(window.localStorage);
    void clearInterview();
  };

  const initials = (name || email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
  const hasOffice = otherModules.length > 0 || officeLinks.length > 0;

  return (
    <>
      <PageHeader title="Me" subtitle={[name || email, roleText].filter(Boolean).join(" · ")} />
      <section aria-label="Signed in as" className="box field-group flex items-center gap-3.5 p-4 lg:hidden">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-radiant text-[20px] font-semibold text-ink">{initials}</span>
        <span className="flex min-w-0 flex-col">
          <b className="truncate text-[18px] font-semibold">{name || email}</b>
          <span className="truncate text-[14px] text-[var(--ink2)]">{roleText}</span>
        </span>
      </section>
      <nav aria-label="On the job" className="box field-group">
        <div className="list-rows">
          <LinkRow href="/technical-reports/me/microphone" icon={<Mic />}>Microphone and glasses</LinkRow>
          <button type="button" onClick={() => setIsInstallOpen((was) => !was)} aria-expanded={isInstallOpen} aria-controls="me-install" className={ROW}>
            <span className="flex items-center"><RowIcon><Smartphone /></RowIcon>Install on this phone</span>
            <span aria-hidden="true" className={`muted inline-block transition-transform duration-150 motion-reduce:transition-none ${isInstallOpen ? "rotate-90" : ""}`}>
              ›
            </span>
          </button>
          {isInstallOpen && (
            <div id="me-install" className="border-t border-[var(--line)] bg-[var(--soft)] px-5 py-3 text-[14px] text-[var(--ink2)]">
              {isAppInstalled ? (
                <p className="m-0">Field Reports is installed. You are using the app now.</p>
              ) : install.way === "prompt" ? (
                <button type="button" onClick={() => void install.install()} className="btn dark sm">
                  Install Field Reports
                </button>
              ) : install.way === "ios" ? (
                <p className="m-0">
                  In Safari, tap Share, then <b>Add to Home Screen</b>. It then opens full screen, like an app.
                </p>
              ) : (
                <p className="m-0">Open this page in Chrome on Android or Safari on iPhone, then use the browser menu to add it to your home screen.</p>
              )}
            </div>
          )}
          <LinkRow href="/technical-reports/me/help" icon={<CircleHelp />}>Help</LinkRow>
        </div>
      </nav>
      {hasOffice && (
        <nav aria-label="Office" className="box field-group">
          <div className="list-rows">
            {officeLinks.map((item) => (
              <LinkRow key={item.href} href={item.href} icon={<SlidersHorizontal />}>
                {item.label}
              </LinkRow>
            ))}
            {otherModules.map((module) => (
              <Link key={module.id} href={module.href}>
                <span className="flex items-center"><RowIcon><ArrowUpRight /></RowIcon>Switch to {module.name}</span>
                <span aria-hidden="true" className="muted">
                  ›
                </span>
              </Link>
            ))}
          </div>
        </nav>
      )}
      <div className="box field-group overflow-hidden">
        <form action={signOut} onSubmit={handleSignOut}>
          <button type="submit" className={`${ROW} justify-center !border-t-0 font-semibold !text-[var(--bad)]`}>
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}
