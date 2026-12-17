"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Camera, ChevronLeft, ChevronRight, Download, FileText, Hand, Keyboard, LogOut, Plus, RotateCcw, Search, Share, UserRound } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";
import { initialsOf } from "@/lib/initials";
import { clearAllDrafts } from "@/lib/offline-draft";
import { clearInterview } from "@/lib/offline-interview-store";
import { NEW_REPORT_ROUTES, OFFLINE_CATCH_UP_HREF, usePhoneLeftovers } from "@/lib/pwa/field-routes";
import { isKeyboardOpen, type FieldScreen } from "./field-app";
import { useInstallOffer } from "./install-app";
import type { AppModule } from "./modules";
import type { NavItem } from "./nav-items";
import { ModuleMark } from "./workspace-card";
import { roleLabel } from "./sidebar-account";

/** A short tap the hand can feel, where the phone offers it (Android). iPhones have no web vibration, so nothing happens there. */
function tapFeedback() {
  try {
    navigator.vibrate?.(8);
  } catch {}
}

/** The list's search field is on the page: bring it into view and put the cursor in it, so the keyboard comes up. */
function focusReportSearch() {
  const field = document.getElementById("report-search");
  field?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  field?.focus({ preventScroll: true });
}

/**
 * The top bar of the installed app below 1024px: a back arrow and the screen's name on a report, the editor or the assistant; the
 * module mark and the company on the screens the tab bar reaches, where the page's own large title follows. It clears the notch.
 */
export function FieldTopBar({ screen, orgName, module }: { screen: FieldScreen; orgName: string; module: AppModule }) {
  return (
    <div className="field-top-bar sticky top-0 z-30 border-b border-hairline bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur-md select-none lg:hidden">
      <div className="flex h-14 items-center gap-1 px-3">
        {screen.back ? (
          <>
            <Link href={screen.back.href} transitionTypes={["nav-back"]} aria-label={`Back to ${screen.back.label}`} className="-ml-1 inline-flex min-h-11 min-w-11 items-center gap-0.5 rounded-control pr-2 text-body-md font-semibold text-action active:bg-board">
              <ChevronLeft aria-hidden="true" className="size-6" />
              <span className="max-sm:sr-only">{screen.back.label}</span>
            </Link>
            <p className="min-w-0 flex-1 truncate text-center text-[17px] font-bold tracking-tight sm:text-left">{screen.title}</p>
            <span aria-hidden="true" className="w-11 sm:hidden" />
          </>
        ) : (
          <>
            <Link href={module.href} aria-label={`${module.name}, ${orgName}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
              <ModuleMark module={module} className="size-8" />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-[15px] font-bold tracking-tight">{module.name}</span>
                <span className="truncate text-label-sm text-ink-2">{orgName}</span>
              </span>
            </Link>
            {screen.tab === "reports" && (
              <button type="button" onClick={focusReportSearch} aria-label="Search reports" className="inline-flex size-11 items-center justify-center rounded-full text-ink active:bg-board">
                <Search aria-hidden="true" className="size-5" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

type MeProps = {
  email: string;
  role?: string;
  orgName: string;
  signOut: () => Promise<void>;
  /** The modules besides the one the member is in, for an owner or admin who also works in Service Pacts. */
  otherModules: AppModule[];
  /** Field Reports pages that have no tab (Webhook, Data retention for owners and admins). */
  extraLinks: NavItem[];
};

/**
 * The bottom tab bar of the installed app below 1024px: Reports, the New report button in the middle and Me. It clears the home
 * indicator, and steps aside while the on-screen keyboard is up so the field being typed in stays in view.
 */
export function FieldTabBar({ screen, canCreate, me }: { screen: FieldScreen; canCreate: boolean; me: MeProps }) {
  const isTyping = useKeyboardOpen();
  if (!screen.showTabs || isTyping) return null;
  const current = (tab: FieldScreen["tab"]) => (screen.tab === tab ? "page" : undefined);
  return (
    <nav aria-label="App" className="field-tab-bar fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur-md select-none lg:hidden">
      <ul className={`mx-auto grid h-16 max-w-md items-center ${canCreate ? "grid-cols-3" : "grid-cols-2"}`}>
        <li className="flex justify-center">
          <Link href="/technical-reports" aria-current={current("reports")} onClick={tapFeedback} className={`flex h-14 min-w-20 flex-col items-center justify-center gap-0.5 rounded-card text-[11px] font-semibold active:bg-board ${screen.tab === "reports" ? "text-action" : "text-ink-2"}`}>
            <FileText aria-hidden="true" className="size-6" />
            Reports
          </Link>
        </li>
        {canCreate && (
          <li className="flex justify-center">
            <NewReportSheet isCurrent={screen.tab === "new"} />
          </li>
        )}
        <li className="flex justify-center">
          <MeSheet {...me} />
        </li>
      </ul>
    </nav>
  );
}

/**
 * True while the on-screen keyboard covers a good part of the screen. The visual viewport shrinks when it opens; its tallest height
 * so far (zoom undone) is the screen with no keyboard, and is measured again when the phone turns.
 */
function useKeyboardOpen(): boolean {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let width = window.innerWidth;
    let tallest = viewport.height * viewport.scale;
    const handleResize = () => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      const height = viewport.height * viewport.scale;
      tallest = Math.max(tallest, height);
      setIsOpen(isKeyboardOpen(height, tallest));
    };
    viewport.addEventListener("resize", handleResize);
    return () => viewport.removeEventListener("resize", handleResize);
  }, []);
  return isOpen;
}

const SHEET = "max-h-[85dvh] gap-0 overflow-y-auto rounded-t-[24px] border-hairline bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden";
const ROW = "flex min-h-16 w-full items-center gap-3.5 rounded-card border border-hairline bg-surface px-3.5 py-2.5 text-left active:scale-[0.98] active:bg-board transition-transform duration-100 motion-reduce:transition-none";

/** The grab handle at the top of a bottom sheet, so it reads as something that slides. */
function Grabber() {
  return <span aria-hidden="true" className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-line-strong" />;
}

function SheetRow({ href, icon, title, text, tone = "plain" }: { href: string; icon: ReactNode; title: string; text: string; tone?: "plain" | "main" | "resume" }) {
  const iconTone = tone === "main" ? "bg-action text-surface" : "bg-action-tint text-action";
  return (
    <SheetClose asChild>
      <Link href={href} transitionTypes={["nav-forward"]} className={`${ROW} ${tone === "resume" ? "border-action-glow bg-action-tint" : ""}`}>
        <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-control ${iconTone}`}>{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[16px] font-bold text-ink">{title}</span>
          <span className="text-body-md text-ink-2">{text}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-2" />
      </Link>
    </SheetClose>
  );
}

/** The raised New report button and its sheet: the three ways to write a report, with anything left on the phone offered first. */
function NewReportSheet({ isCurrent }: { isCurrent: boolean }) {
  const left = usePhoneLeftovers();
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button type="button" onClick={tapFeedback} aria-label="New report" aria-current={isCurrent ? "page" : undefined} className="-mt-6 grid size-[60px] place-items-center rounded-[20px] border-4 border-ground bg-action text-surface shadow-lift transition-transform duration-100 active:scale-95 motion-reduce:transition-none">
          <Plus aria-hidden="true" className="size-7" strokeWidth={2.6} />
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className={SHEET}>
        <Grabber />
        <SheetTitle className="px-1 pt-1 text-[19px] font-extrabold tracking-tight text-ink">New report</SheetTitle>
        <SheetDescription className="px-1 pb-3 text-body-md text-ink-2">How do you want to write it? Nothing is sent until you check it.</SheetDescription>
        <div className="flex flex-col gap-2.5">
          {left.offlineAnswers && <SheetRow href={OFFLINE_CATCH_UP_HREF} tone="resume" icon={<RotateCcw className="size-5" />} title="Fill in the report you recorded" text={`You recorded it with no signal. ${ASSISTANT_NAME} can fill it in now.`} />}
          {left.talked && <SheetRow href={NEW_REPORT_ROUTES.camera} tone="resume" icon={<RotateCcw className="size-5" />} title="Resume the conversation" text="It was kept on this phone." />}
          {left.typed && <SheetRow href={NEW_REPORT_ROUTES.typing} tone="resume" icon={<RotateCcw className="size-5" />} title="Continue typing" text="Your unsaved report was kept on this phone." />}
          <SheetRow href={NEW_REPORT_ROUTES.handsFree} tone="main" icon={<Hand className="size-5" />} title="Hands free" text={`Talk it through with ${ASSISTANT_NAME}, phone in your pocket`} />
          <SheetRow href={NEW_REPORT_ROUTES.camera} icon={<Camera className="size-5" />} title="Talk and show" text="Talk with the camera ready for nameplates" />
          <SheetRow href={NEW_REPORT_ROUTES.typing} icon={<Keyboard className="size-5" />} title="Type it" text="The five-step form, works with no signal" />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Me: who is signed in, the other module, the office pages, installing the app and signing out. */
function MeSheet({ email, role, orgName, signOut, otherModules, extraLinks }: MeProps) {
  const install = useInstallOffer({ respectDismiss: false });
  const linkRow = "flex min-h-13 items-center justify-between gap-3 border-b border-hairline px-4 text-[15px] font-medium text-ink last:border-0 active:bg-board";
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button type="button" onClick={tapFeedback} className="flex h-14 min-w-20 flex-col items-center justify-center gap-0.5 rounded-card text-[11px] font-semibold text-ink-2 active:bg-board">
          <UserRound aria-hidden="true" className="size-6" />
          Me
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className={SHEET}>
        <Grabber />
        <div className="flex items-center gap-3 px-1 pt-1 pb-4">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-action-tint text-body-md font-extrabold text-action-press">{initialsOf(email)}</span>
          <span className="flex min-w-0 flex-col">
            <SheetTitle className="truncate text-[16px] font-bold text-ink">{email}</SheetTitle>
            <SheetDescription className="truncate text-body-md text-ink-2">{`${roleLabel(role) ?? "Member"} · ${orgName}`}</SheetDescription>
          </span>
        </div>
        {(otherModules.length > 0 || extraLinks.length > 0) && (
          <div className="mb-3 overflow-hidden rounded-card border border-hairline">
            {otherModules.map((module) => (
              <SheetClose asChild key={module.id}>
                <Link href={module.href} className={linkRow}>
                  <span className="flex items-center gap-2.5"><ModuleMark module={module} className="size-7" />Switch to {module.name}</span>
                  <ChevronRight aria-hidden="true" className="size-5 text-ink-2" />
                </Link>
              </SheetClose>
            ))}
            {extraLinks.map((item) => (
              <SheetClose asChild key={item.href}>
                <Link href={item.href ?? "/technical-reports"} transitionTypes={["nav-forward"]} className={linkRow}>
                  {item.label}
                  <ChevronRight aria-hidden="true" className="size-5 text-ink-2" />
                </Link>
              </SheetClose>
            ))}
          </div>
        )}
        {install.way === "prompt" && (
          <button type="button" onClick={() => void install.install()} className={`${ROW} mb-3`}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-control bg-action-tint text-action"><Download className="size-5" /></span>
            <span className="flex flex-col gap-0.5"><span className="text-[16px] font-bold text-ink">Install on this phone</span><span className="text-body-md text-ink-2">Opens full screen, like an app</span></span>
          </button>
        )}
        {install.way === "ios" && (
          <div className="mb-3 flex items-start gap-3.5 rounded-card border border-hairline px-3.5 py-3">
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-control bg-action-tint text-action"><Share className="size-5" /></span>
            <p className="text-body-md text-ink-2"><span className="block text-[16px] font-bold text-ink">Put it on your home screen</span>Tap Share in Safari, then <span className="font-semibold text-ink">Add to Home Screen</span>.</p>
          </div>
        )}
        <form action={signOut} onSubmit={() => { clearAllDrafts(window.localStorage); void clearInterview(); }}>
          <button type="submit" className="flex min-h-13 w-full items-center gap-2.5 rounded-card border border-hairline px-4 text-[15px] font-semibold text-danger active:bg-board">
            <LogOut aria-hidden="true" className="size-5" />
            Sign out
          </button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
