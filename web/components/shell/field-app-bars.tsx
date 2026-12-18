"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Camera, ChevronLeft, Hand, Keyboard, List, Plus, SlidersHorizontal, UserRound } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NEW_REPORT_ROUTES } from "@/lib/pwa/field-routes";
import { isKeyboardOpen, type FieldScreen } from "./field-app";

/** A short tap the hand can feel, where the phone offers it (Android). iPhones have no web vibration, so nothing happens there. */
function tapFeedback() {
  try {
    navigator.vibrate?.(8);
  } catch {}
}

/** The list's type, technician and date filters fold away on a phone; the top bar's Filters button opens them. */
function toggleReportFilters() {
  document.getElementById("report-filters-toggle")?.click();
}

/**
 * The top bar of the installed app below 1024px, as in the approved mockup: a large title on the screens the tab bar reaches (with
 * Filters on Reports), a back arrow and the screen's name everywhere else. It clears the notch.
 */
export function FieldTopBar({ screen }: { screen: FieldScreen }) {
  return (
    <div className="field-top-bar sticky top-0 z-30 border-b border-hairline bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur-md select-none lg:hidden">
      <div className="flex min-h-14 items-center gap-2 px-4 py-1.5">
        {screen.back ? (
          <>
            <Link href={screen.back.href} transitionTypes={["nav-back"]} aria-label={`Back to ${screen.back.label}`} className="-ml-2.5 inline-flex min-h-11 min-w-11 items-center justify-center gap-0.5 rounded-full text-body-md font-semibold text-ink active:bg-board sm:pr-2">
              <ChevronLeft aria-hidden="true" className="size-6" />
              <span className="max-sm:sr-only">{screen.back.label}</span>
            </Link>
            <p className="min-w-0 flex-1 truncate text-[17px] font-semibold tracking-[-0.01em]">{screen.title}</p>
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1 truncate text-[32px] leading-tight font-medium tracking-[-0.035em]">{screen.title}</p>
            {screen.tab === "reports" && (
              <button type="button" onClick={toggleReportFilters} aria-label="Filters" aria-controls="report-more-filters" className="inline-flex size-11 items-center justify-center rounded-full bg-surface ring-1 ring-ink/10 text-ink-nav active:bg-board">
                <SlidersHorizontal aria-hidden="true" className="size-5" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const TAB = "flex h-14 min-w-20 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold active:bg-ground";

/**
 * The bottom tab bar of the installed app below 1024px: Reports, the New report button in the middle and Me. It clears the home
 * indicator, and steps aside while the on-screen keyboard is up so the field being typed in stays in view.
 */
export function FieldTabBar({ screen, canCreate }: { screen: FieldScreen; canCreate: boolean }) {
  const isTyping = useKeyboardOpen();
  if (!screen.showTabs || isTyping) return null;
  const current = (tab: FieldScreen["tab"]) => (screen.tab === tab ? "page" : undefined);
  const tone = (tab: FieldScreen["tab"]) => (screen.tab === tab ? "text-ink" : "text-ink-2");
  return (
    <nav aria-label="App" className="field-tab-bar fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 rounded-[24px] bg-surface/95 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] shadow-panel ring-1 ring-ink/5 backdrop-blur-md select-none lg:hidden">
      <ul className={`mx-auto grid h-16 max-w-md items-center ${canCreate ? "grid-cols-3" : "grid-cols-2"}`}>
        <li className="flex justify-center">
          <Link href="/technical-reports" aria-current={current("reports")} onClick={tapFeedback} className={`${TAB} ${tone("reports")}`}>
            <List aria-hidden="true" className="size-6" />
            Reports
          </Link>
        </li>
        {canCreate && (
          <li className="flex justify-center">
            <NewReportSheet isCurrent={screen.tab === "new"} />
          </li>
        )}
        <li className="flex justify-center">
          <Link href="/technical-reports/me" aria-current={current("me")} onClick={tapFeedback} className={`${TAB} ${tone("me")}`}>
            <UserRound aria-hidden="true" className="size-6" />
            Me
          </Link>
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
const ROW = "flex min-h-16 w-full items-center gap-3.5 rounded-2xl bg-surface ring-1 ring-ink/5 px-3.5 py-2.5 text-left active:scale-[0.98] active:bg-board transition-transform duration-100 motion-reduce:transition-none";

/** The grab handle at the top of a bottom sheet, so it reads as something that slides. */
function Grabber() {
  return <span aria-hidden="true" className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-line-strong" />;
}

function SheetRow({ href, icon, title, text }: { href: string; icon: ReactNode; title: string; text: string }) {
  return (
    <SheetClose asChild>
      <Link href={href} transitionTypes={["nav-forward"]} className={ROW}>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-ground text-ink ring-1 ring-ink/5">{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[16px] font-semibold text-ink">{title}</span>
          <span className="text-body-md text-ink-2">{text}</span>
        </span>
      </Link>
    </SheetClose>
  );
}

/**
 * The raised New report button and its sheet: only the three ways to write a report, as in the approved mockup. Work left on the
 * phone (a typed draft, a conversation, answers recorded with no signal) is offered at the top of the Reports list instead.
 */
function NewReportSheet({ isCurrent }: { isCurrent: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button type="button" onClick={tapFeedback} aria-label="New report" aria-current={isCurrent ? "page" : undefined} className="-mt-7 grid size-[60px] place-items-center rounded-full border-4 border-ground bg-ink text-surface shadow-lift transition-transform duration-100 active:scale-95 motion-reduce:transition-none">
          <Plus aria-hidden="true" className="size-7" strokeWidth={2.6} />
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className={SHEET}>
        <Grabber />
        <SheetTitle className="px-1 pt-1.5 pb-3 text-[20px] font-medium tracking-[-0.02em] text-ink">New report</SheetTitle>
        <SheetDescription className="sr-only">How do you want to write it? Nothing is sent until you check it.</SheetDescription>
        <div className="flex flex-col gap-2.5">
          <SheetRow href={NEW_REPORT_ROUTES.handsFree} icon={<Hand className="size-5" />} title="Hands free" text="Talk it through, phone in your pocket" />
          <SheetRow href={NEW_REPORT_ROUTES.camera} icon={<Camera className="size-5" />} title="Talk and show" text="Talk with the camera on" />
          <SheetRow href={NEW_REPORT_ROUTES.typing} icon={<Keyboard className="size-5" />} title="Type it" text="The five-step form" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
