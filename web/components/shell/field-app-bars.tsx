"use client";

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import Link from "next/link";
import { Camera, ChevronLeft, Keyboard, Mic, Search, SlidersHorizontal, X } from "lucide-react";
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
function handleFilters() {
  document.getElementById("report-filters-toggle")?.click();
}

/** The top bar's Search button: brings the list's search field into view and puts the cursor in it. */
function handleSearch() {
  const field = document.getElementById("report-search");
  field?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  field?.focus({ preventScroll: true });
}

const ROUND = "inline-flex size-11 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-ink/10 transition-transform duration-100 active:scale-95 motion-reduce:transition-none";

/**
 * The app bar of Field Reports below 1024px (SP-21, approved mockup): a large title on the screens the tab bar reaches (Search and
 * Filters on Reports), and elsewhere the back arrow with the screen you came from, the screen's name in the middle. The large title
 * shrinks once the page scrolls, as on a phone. It clears the notch and blurs what scrolls under it.
 */
export function FieldTopBar({ screen }: { screen: FieldScreen }) {
  const isCompact = useScrolledPast(24);
  return (
    <div className="field-top-bar rd-live sticky top-0 z-30 bg-[#f9fafb]/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl select-none lg:hidden">
      {screen.back ? (
        <div className="mx-auto grid min-h-12 max-w-[672px] grid-cols-[1fr_auto_1fr] items-center px-1.5">
          <Link href={screen.back.href} transitionTypes={["nav-back"]} onClick={tapFeedback} className="inline-flex min-h-11 items-center gap-0.5 justify-self-start rounded-full pr-2 text-[17px] text-[#2563eb] active:opacity-50">
            <ChevronLeft aria-hidden="true" className="size-7" strokeWidth={2.2} />
            <span className="sr-only">Back to </span>
            {screen.back.label}
          </Link>
          <p className="max-w-[52vw] truncate text-[17px] font-semibold text-ink">{screen.title}</p>
          <span />
        </div>
      ) : (
        <div className={`mx-auto flex max-w-[672px] items-center gap-2 px-4 transition-[padding] duration-200 motion-reduce:transition-none ${isCompact ? "py-1" : "pt-3 pb-1"}`}>
          <p className={`min-w-0 flex-1 truncate leading-[1.1] font-semibold tracking-[-0.03em] text-ink transition-[font-size] duration-200 motion-reduce:transition-none ${isCompact ? "text-[20px]" : "text-[34px]"}`}>{screen.title}</p>
          {screen.tab === "reports" && (
            <>
              <button type="button" onClick={handleSearch} aria-label="Search reports" className={ROUND}>
                <Search aria-hidden="true" className="size-5" />
              </button>
              <button type="button" onClick={handleFilters} aria-label="Filters" aria-controls="report-more-filters" className={ROUND}>
                <SlidersHorizontal aria-hidden="true" className="size-5" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** True once the page has scrolled more than `offset` pixels: the large title then shrinks. */
function useScrolledPast(offset: number): boolean {
  const [isPast, setIsPast] = useState(false);
  useEffect(() => {
    const handleScroll = () => setIsPast(window.scrollY > offset);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [offset]);
  return isPast;
}

/** The Reports tab's icon: a report sheet, filled when the tab is current. */
function ReportsIcon({ isOn }: { isOn: boolean }) {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill={isOn ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="4" y="3" width="16" height="18" rx="3" />
      <path d="M8 8h8M8 12h8M8 16h5" stroke={isOn ? "#fff" : "currentColor"} />
    </svg>
  );
}

/** The Me tab's icon: a person, filled when the tab is current. */
function MeIcon({ isOn }: { isOn: boolean }) {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill={isOn ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="4" />
      <path d={isOn ? "M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6z" : "M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"} />
    </svg>
  );
}

const TAB = "grid min-h-11 w-16 justify-items-center gap-0.5 text-[11px] font-semibold transition-transform duration-100 active:scale-95 motion-reduce:transition-none";

/**
 * The tab bar of Field Reports below 1024px (SP-21, approved mockup): Reports, the round New report button in the middle and Me, on a
 * frosted bar across the bottom that clears the home indicator. It steps aside while the keyboard is up so the field stays in view.
 */
export function FieldTabBar({ screen, canCreate }: { screen: FieldScreen; canCreate: boolean }) {
  const isTyping = useKeyboardOpen();
  if (!screen.showTabs || isTyping) return null;
  const isReports = screen.tab === "reports";
  const isMe = screen.tab === "me";
  return (
    <nav aria-label="App" className="field-tab-bar rd-live fixed inset-x-0 bottom-0 z-30 bg-white/85 pt-2 pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] shadow-[0_-1px_0_rgba(3,7,18,.08)] backdrop-blur-xl select-none lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-[1fr_auto_1fr] items-center">
        <li className="flex justify-center">
          <Link href="/technical-reports" transitionTypes={["nav-tab"]} aria-current={isReports ? "page" : undefined} onClick={tapFeedback} className={`${TAB} ${isReports ? "text-ink" : "text-[#6b7280]"}`}>
            <ReportsIcon isOn={isReports} />
            Reports
          </Link>
        </li>
        <li className="flex justify-center">{canCreate ? <NewReportSheet isCurrent={screen.tab === "new"} /> : <span className="block w-14" />}</li>
        <li className="flex justify-center">
          <Link href="/technical-reports/me" transitionTypes={["nav-tab"]} aria-current={isMe ? "page" : undefined} onClick={tapFeedback} className={`${TAB} ${isMe ? "text-ink" : "text-[#6b7280]"}`}>
            <MeIcon isOn={isMe} />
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

function SheetRow({ href, icon, title, text, isPacts = false }: { href: string; icon: ReactNode; title: string; text: string; isPacts?: boolean }) {
  return (
    <SheetClose asChild>
      <Link href={href} transitionTypes={["nav-up"]} className="flex min-h-[72px] items-center gap-3.5 rounded-[18px] bg-white px-4 py-3 ring-1 ring-ink/[.07] transition-transform duration-100 active:scale-[0.98] active:bg-[#f3f4f6] motion-reduce:transition-none">
        <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-full text-ink ${isPacts ? "bg-radiant" : "bg-[#f3f4f6]"}`}>{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] font-semibold text-ink">{title}</span>
          <span className="text-[14px] text-[#4b5563]">{text}</span>
        </span>
      </Link>
    </SheetClose>
  );
}

/** How far down a finger has to pull the sheet before letting go closes it. */
const PULL_TO_CLOSE = 80;

/**
 * The round New report button and its sheet (SP-21 mockup): the page behind dims, the sheet springs up with a grab handle, and a pull
 * down closes it as on a phone. Only the three ways to write a report; work left on the phone is on the Reports list instead.
 */
function NewReportSheet({ isCurrent }: { isCurrent: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pull, setPull] = useState(0);
  const start = useRef<number | null>(null);

  const handleTouchStart = (event: TouchEvent) => {
    start.current = event.touches[0]?.clientY ?? null;
  };
  const handleTouchMove = (event: TouchEvent) => {
    if (start.current === null) return;
    setPull(Math.max(0, (event.touches[0]?.clientY ?? start.current) - start.current));
  };
  const handleTouchEnd = () => {
    if (pull > PULL_TO_CLOSE) setIsOpen(false);
    start.current = null;
    setPull(0);
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <button type="button" onClick={tapFeedback} aria-label="New report" aria-current={isCurrent ? "page" : undefined} className="grid size-14 place-items-center rounded-full bg-ink text-white shadow-[0_8px_20px_-6px_rgba(3,7,18,.5)] transition-transform duration-100 active:scale-90 motion-reduce:transition-none">
          <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={pull > 0 ? { transform: `translateY(${pull}px)` } : undefined}
        className="field-sheet max-h-[85dvh] gap-0 overflow-y-auto rounded-t-[28px] border-0 bg-[#f9fafb] px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] font-sans text-ink shadow-[0_-20px_40px_rgba(3,7,18,.18)] lg:hidden"
      >
        <span aria-hidden="true" className="mx-auto mb-3.5 block h-[5px] w-10 rounded-full bg-[#d1d5db]" />
        <div className="flex items-center px-1">
          <SheetTitle className="flex-1 text-[22px] font-semibold tracking-[-0.02em] text-ink">New report</SheetTitle>
          <SheetClose className="grid size-11 place-items-center rounded-full bg-[#eceef1] text-[#4b5563]" aria-label="Close">
            <X aria-hidden="true" className="size-[18px]" strokeWidth={2.4} />
          </SheetClose>
        </div>
        <SheetDescription className="mx-1 mt-0.5 mb-4 text-[15px] text-[#4b5563]">How do you want to write it? Nothing is sent until you check it.</SheetDescription>
        <div className="flex flex-col gap-2.5">
          <SheetRow href={NEW_REPORT_ROUTES.handsFree} isPacts icon={<Mic className="size-[22px]" />} title="Hands free" text="Talk it through, phone in your pocket" />
          <SheetRow href={NEW_REPORT_ROUTES.camera} icon={<Camera className="size-[22px]" />} title="Talk and show" text="Talk with the camera on" />
          <SheetRow href={NEW_REPORT_ROUTES.typing} icon={<Keyboard className="size-[22px]" />} title="Type it" text="The five-step form" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
