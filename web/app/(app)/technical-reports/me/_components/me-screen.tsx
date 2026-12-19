"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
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

function LinkRow({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} transitionTypes={["nav-forward"]}>
      <span>{children}</span>
      <span aria-hidden="true" className="muted">
        ›
      </span>
    </Link>
  );
}

/**
 * The Me screen (SP-10, approved mockup): a card with who is signed in, then one list of what a technician needs on the phone.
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

  return (
    <>
      <PageHeader title="Me" subtitle={[name || email, roleText].filter(Boolean).join(" · ")} />
      <nav aria-label="Me" className="box">
        <div className="list-rows">
          <LinkRow href="/technical-reports/me/microphone">Microphone and glasses</LinkRow>
          <button type="button" onClick={() => setIsInstallOpen((was) => !was)} aria-expanded={isInstallOpen} aria-controls="me-install" className={ROW}>
            <span>Install on this phone</span>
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
          <LinkRow href="/technical-reports/me/help">Help</LinkRow>
          {otherModules.map((module) => (
            <Link key={module.id} href={module.href}>
              <span>Switch to {module.name}</span>
              <span aria-hidden="true" className="muted">
                ›
              </span>
            </Link>
          ))}
          {officeLinks.map((item) => (
            <LinkRow key={item.href} href={item.href}>
              {item.label}
            </LinkRow>
          ))}
          <form action={signOut} onSubmit={handleSignOut} className="contents">
            <button type="submit" className={`${ROW} !text-[var(--bad)]`}>
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </nav>
    </>
  );
}
