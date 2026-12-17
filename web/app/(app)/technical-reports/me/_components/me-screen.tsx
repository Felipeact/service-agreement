"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Download, Glasses, LifeBuoy, LogOut, Share, Smartphone } from "lucide-react";
import { initialsOf } from "@/lib/initials";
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

const ROW = "flex min-h-[52px] w-full items-center gap-3 border-b border-hairline px-4 text-left text-[15px] font-medium text-ink last:border-0 active:bg-board";

function RowIcon({ children }: { children: ReactNode }) {
  return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-control bg-action-tint text-action">{children}</span>;
}

function LinkRow({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link href={href} transitionTypes={["nav-forward"]} className={ROW}>
      <RowIcon>{icon}</RowIcon>
      <span className="flex-1">{children}</span>
      <ChevronRight aria-hidden="true" className="size-5 text-ink-2" />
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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3.5">
      <h1 className="text-headline-lg leading-9 font-extrabold tracking-[-0.02em] max-lg:sr-only">Me</h1>
      <section aria-label="Signed in as" className="flex items-center gap-3 rounded-panel border border-hairline bg-surface p-4">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-action-tint text-body-md font-extrabold text-action-press">{initialsOf(email)}</span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[16px] font-bold text-ink">{name || email}</span>
          <span className="truncate text-body-md text-ink-2">{roleText}</span>
          {name && <span className="truncate text-label-sm text-ink-2">{email}</span>}
        </span>
      </section>

      <nav aria-label="Me" className="overflow-hidden rounded-panel border border-hairline bg-surface">
        <LinkRow href="/technical-reports/me/microphone" icon={<Glasses className="size-4" />}>Microphone and glasses</LinkRow>
        <button type="button" onClick={() => setIsInstallOpen((was) => !was)} aria-expanded={isInstallOpen} aria-controls="me-install" className={ROW}>
          <RowIcon><Smartphone className="size-4" /></RowIcon>
          <span className="flex-1">Install on this phone</span>
          <ChevronRight aria-hidden="true" className={`size-5 text-ink-2 transition-transform duration-150 motion-reduce:transition-none ${isInstallOpen ? "rotate-90" : ""}`} />
        </button>
        {isInstallOpen && (
          <div id="me-install" className="border-b border-hairline bg-ground px-4 py-3 text-body-md text-ink-2">
            {isAppInstalled ? (
              <p>Field Reports is installed. You are using the app now.</p>
            ) : install.way === "prompt" ? (
              <button type="button" onClick={() => void install.install()} className="inline-flex min-h-11 items-center gap-2 rounded-control bg-action px-4 font-semibold text-surface active:bg-action-press">
                <Download aria-hidden="true" className="size-4" />Install Field Reports
              </button>
            ) : install.way === "ios" ? (
              <p className="flex gap-2"><Share aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-action" /><span>In Safari, tap Share, then <span className="font-semibold text-ink">Add to Home Screen</span>. It then opens full screen, like an app.</span></p>
            ) : (
              <p>Open this page in Chrome on Android or Safari on iPhone, then use the browser menu to add it to your home screen.</p>
            )}
          </div>
        )}
        <LinkRow href="/technical-reports/me/help" icon={<LifeBuoy className="size-4" />}>Help</LinkRow>
        {otherModules.map((module) => (
          <Link key={module.id} href={module.href} className={ROW}>
            <RowIcon><ChevronRight className="size-4" /></RowIcon>
            <span className="flex-1">Switch to {module.name}</span>
            <ChevronRight aria-hidden="true" className="size-5 text-ink-2" />
          </Link>
        ))}
        {officeLinks.map((item) => (
          <LinkRow key={item.href} href={item.href} icon={<ChevronRight className="size-4" />}>{item.label}</LinkRow>
        ))}
        <form action={signOut} onSubmit={handleSignOut}>
          <button type="submit" className={`${ROW} text-danger`}>
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-control bg-danger/10 text-danger"><LogOut className="size-4" /></span>
            <span className="flex-1">Sign out</span>
          </button>
        </form>
      </nav>
    </div>
  );
}
