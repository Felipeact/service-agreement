"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { isKeyboardOpen } from "./field-app";
import type { ServicePactsScreen, ServicePactsTab } from "./sp-app";

/** A short tap the hand can feel, where the phone offers it (Android). iPhones have no web vibration, so nothing happens there. */
function tapFeedback() {
  try {
    navigator.vibrate?.(8);
  } catch {}
}

const ROUND = "inline-flex size-11 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-ink/10 transition-transform duration-100 active:scale-95 motion-reduce:transition-none";

/** Where the back arrow goes: the screen the person came from for a record several screens open, else its list. */
export type BackStep = { href: string; label: string };

/**
 * The app bar of Service Pacts below 1024px (SP-22, approved mockup): a large title on the tab screens (Search beside it), and elsewhere
 * the back arrow with the screen you came from and this screen's name in the middle. The large title shrinks once the page scrolls.
 */
export function ServicePactsTopBar({ screen, back }: { screen: ServicePactsScreen; back: BackStep | null }) {
  const isCompact = useScrolledPast(24);
  return (
    <div className="field-top-bar rd-live sticky top-0 z-30 bg-[#f9fafb]/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl select-none lg:hidden">
      {back ? (
        <div className="mx-auto grid min-h-12 max-w-[960px] grid-cols-[1fr_auto_1fr] items-center px-1.5">
          <Link href={back.href} transitionTypes={["nav-back"]} onClick={tapFeedback} className="inline-flex min-h-11 max-w-full items-center gap-0.5 justify-self-start rounded-full pr-2 text-[17px] text-[#2563eb] active:opacity-50">
            <ChevronLeft aria-hidden="true" className="size-7 shrink-0" strokeWidth={2.2} />
            <span className="sr-only">Back to </span>
            <span className="truncate">{back.label}</span>
          </Link>
          <p className="max-w-[44vw] truncate text-[17px] font-semibold text-ink">{screen.title}</p>
          <span />
        </div>
      ) : (
        <div className={`mx-auto flex max-w-[960px] items-center gap-2 px-4 transition-[padding] duration-200 motion-reduce:transition-none ${isCompact ? "py-1" : "pt-3 pb-1"}`}>
          <p className={`min-w-0 flex-1 truncate leading-[1.1] font-semibold tracking-[-0.03em] text-ink transition-[font-size] duration-200 motion-reduce:transition-none ${isCompact ? "text-[20px]" : "text-[34px]"}`}>{screen.title}</p>
          {screen.tab !== "more" && (
            <Link href="/search" aria-label="Search customers, sites, agreements" onClick={tapFeedback} transitionTypes={["nav-forward"]} className={ROUND}>
              <Search aria-hidden="true" className="size-5" />
            </Link>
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

/** True while the on-screen keyboard covers a good part of the screen (see field-app-bars.tsx for the same rule). */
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

/** The tab icons from the mockup: stroke icons, a little heavier on the current tab. */
const ICONS: Record<ServicePactsTab, ReactNode> = {
  pipeline: <path d="M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v5h-4z" />,
  agreements: (
    <>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h6" />
    </>
  ),
  customers: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.3 2.4 4 5" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </>
  ),
};

const TABS: { tab: ServicePactsTab; label: string; href: string }[] = [
  { tab: "pipeline", label: "Pipeline", href: "/pipeline" },
  { tab: "agreements", label: "Agreements", href: "/agreements" },
  { tab: "customers", label: "Customers", href: "/customers" },
  { tab: "more", label: "More", href: "/more" },
];

function TabLink({ item, current }: { item: (typeof TABS)[number]; current: ServicePactsTab | null }) {
  const isOn = item.tab === current;
  return (
    <li className="flex justify-center">
      <Link
        href={item.href}
        transitionTypes={["nav-tab"]}
        aria-current={isOn ? "page" : undefined}
        onClick={tapFeedback}
        className={`grid min-h-12 w-full justify-items-center content-center gap-0.5 text-[11px] font-semibold transition-transform duration-100 active:scale-95 motion-reduce:transition-none ${isOn ? "text-ink" : "text-[#4b5563]"}`}
      >
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isOn ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
          {ICONS[item.tab]}
        </svg>
        {item.label}
      </Link>
    </li>
  );
}

/**
 * The tab bar of Service Pacts below 1024px (SP-22, approved mockup): Pipeline, Agreements, the round New agreement button in the
 * middle, Customers and More, on a frosted bar that clears the home indicator. `newAgreement` is the New agreement launcher (its
 * button becomes the round +, its dialog a bottom sheet); a viewer gets no + . It steps aside while the keyboard is up.
 */
export function ServicePactsTabBar({ screen, newAgreement }: { screen: ServicePactsScreen; newAgreement?: ReactNode }) {
  const isTyping = useKeyboardOpen();
  if (!screen.showTabs) return null;
  // While typing the bar slides away instead of unmounting: the New agreement sheet lives in it and must stay open.
  return (
    <nav aria-label="App" className={`field-tab-bar sp-tab-bar rd-live fixed transition-transform duration-200 motion-reduce:transition-none ${isTyping ? "translate-y-[120%]" : ""} inset-x-0 bottom-0 z-30 bg-white/85 pt-1.5 pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] shadow-[0_-1px_0_rgba(3,7,18,.08)] backdrop-blur-xl select-none lg:hidden`}>
      <ul className="mx-auto grid max-w-xl grid-cols-[repeat(2,minmax(0,1fr))_auto_repeat(2,minmax(0,1fr))] items-center gap-1">
        <TabLink item={TABS[0]!} current={screen.tab} />
        <TabLink item={TABS[1]!} current={screen.tab} />
        <li className="sp-plus flex justify-center">{newAgreement ?? <span className="block w-14" />}</li>
        <TabLink item={TABS[2]!} current={screen.tab} />
        <TabLink item={TABS[3]!} current={screen.tab} />
      </ul>
    </nav>
  );
}
