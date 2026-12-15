import Link from "next/link";
import type { ReactNode } from "react";
import { COPYRIGHT, FOOTER_GROUPS, HOSTING_SHORT } from "@/components/site/content";
import { ProductMark } from "@/components/ui/product-mark";
import { SiteHeader } from "@/components/site/sheet/header";
import { Arrive, DrawnRule, MotionRoot, OpeningTitle, Settle } from "@/components/site/sheet/motion";
import { DraftingCursor, RisingHeading } from "@/components/site/sheet/effects";

/** The drafting grid behind every Night surface of design A: 32px squares in faint glow blue. */
export const GRID =
  "bg-[linear-gradient(to_right,rgba(143,176,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(143,176,255,0.07)_1px,transparent_1px)] bg-[size:32px_32px]";

/** The width every section shares, with the side padding. */
export function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

/** A primary, ghost (on Night) or outline button that is a link. Email and outside addresses are plain anchors. */
export function ActionLink({ href, children, tone = "primary" }: { href: string; children: ReactNode; tone?: "primary" | "ghost" | "outline" }) {
  const tones = {
    primary: "bg-action text-surface hover:bg-action-hover",
    ghost: "border border-night-line text-surface hover:border-night-ink hover:bg-night-raised",
    outline: "border border-line-strong bg-surface text-ink hover:border-ink-2",
  };
  const className = `inline-flex min-h-12 items-center justify-center rounded-control px-6 text-[15px] font-semibold transition-colors ${tones[tone]}`;
  if (href.startsWith("mailto:") || href.startsWith("http")) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/**
 * The opening of an inner page: a Night sheet with the drafting grid, the title in heavy tight type, one paragraph and its
 * actions. `aside` takes the page's own drawing or sample on wide screens.
 */
export function PageOpening({ title, text, children, aside }: { title: string; text: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section className={`relative bg-night text-surface ${GRID}`}>
      <DraftingCursor />
      <Wrap className={`relative grid items-center gap-12 pt-14 pb-16 lg:pt-20 lg:pb-24 ${aside ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
        <div className="flex flex-col gap-6">
          <OpeningTitle text={title} className="max-w-[16ch] text-[40px] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance sm:text-[56px] xl:text-[68px]" />
          <Arrive delay={0.35}>
            <p className="max-w-[54ch] text-[17px] leading-relaxed text-night-ink">{text}</p>
          </Arrive>
          {children && (
            <Arrive delay={0.5} className="flex flex-col gap-3 sm:flex-row">
              {children}
            </Arrive>
          )}
        </div>
        {aside && (
          <Arrive delay={0.4} from="right" className="min-w-0">
            {aside}
          </Arrive>
        )}
      </Wrap>
    </section>
  );
}

/** A section heading in design A's voice: heavy, tight, with an optional line of plain text under it. */
export function Heading({ title, text, id, onNight = false }: { title: string; text?: string; id?: string; onNight?: boolean }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <RisingHeading id={id} text={title} className="text-[32px] leading-[1.02] font-extrabold tracking-[-0.04em] text-balance sm:text-[44px]" />
      {text && <p className={`max-w-[60ch] text-body-lg leading-relaxed ${onNight ? "text-night-ink" : "text-ink-nav"}`}>{text}</p>}
    </div>
  );
}

/** One band of a page. Surface and ground alternate; Night is kept for the opening and the closing. */
export function Band({ children, tone = "surface", id, label }: { children: ReactNode; tone?: "surface" | "ground" | "night"; id?: string; label?: string }) {
  const tones = { surface: "bg-surface", ground: "bg-ground", night: `bg-night text-surface ${GRID}` };
  return (
    <section id={id} aria-label={label} className={`relative scroll-mt-16 ${tones[tone]}`}>
      {tone === "night" && <DraftingCursor />}
      <Wrap className="relative flex flex-col gap-10 py-16 lg:py-24">{children}</Wrap>
    </section>
  );
}

/** Facts set side by side between hairlines, where other sites put ratings and logos. */
export function FactRow({ facts }: { facts: readonly { title: string; text: string }[] }) {
  return (
    <ul className="grid grid-cols-1 divide-y divide-hairline sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
      {facts.map((fact) => (
        <li key={fact.title} className="flex flex-col gap-1 py-5 lg:px-6 lg:first:pl-0">
          <span className="text-[15px] font-semibold">{fact.title}</span>
          <span className="text-body-md text-ink-2">{fact.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Titled points in a ruled grid: each sits under a strong top rule, like notes on a drawing. */
export function RuledList({ items, columns = 3 }: { items: readonly { title: string; text: string }[]; columns?: 2 | 3 }) {
  return (
    <ul className={`grid gap-x-10 gap-y-8 sm:grid-cols-2 ${columns === 3 ? "lg:grid-cols-3" : ""}`}>
      {items.map((item, index) => (
        <li key={item.title} className="relative flex flex-col gap-2 pt-4">
          <DrawnRule delay={(index % columns) * 0.12} />
          <h3 className="text-[18px] leading-snug font-bold tracking-[-0.02em]">{item.title}</h3>
          <p className="text-[15px] leading-relaxed text-ink-nav">{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** The Night closing band: one large line and one action. */
export function ClosingBand({ title, text, href = "/register", action = "Get started", children }: { title: string; text?: string; href?: string; action?: string; children?: ReactNode }) {
  return (
    <section className={`relative bg-night text-surface ${GRID}`}>
      <DraftingCursor />
      <Wrap className="relative flex flex-col items-start gap-8 py-16 lg:flex-row lg:items-end lg:justify-between lg:py-24">
        <Settle className="flex max-w-4xl flex-col gap-4">
          <RisingHeading text={title} className="text-[36px] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance sm:text-[56px]" />
          {text && <p className="max-w-[56ch] text-body-lg text-night-ink">{text}</p>}
        </Settle>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <ActionLink href={href}>{action}</ActionLink>
          {children}
        </div>
      </Wrap>
    </section>
  );
}

/** The public footer: Night, the three link groups of the site and the hosting line. */
export function SiteFooter() {
  return (
    <footer className="border-t border-night-line bg-night text-night-ink">
      <Wrap className="grid gap-10 py-14 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-3">
          <Link href="/" className="flex min-h-11 w-fit items-center gap-2.5 text-surface">
            <ProductMark className="size-7" />
            <span className="text-[17px] font-extrabold tracking-[-0.03em]">Service Pacts</span>
          </Link>
          <p className="max-w-[40ch] text-body-md leading-relaxed">Recurring service agreements for trade contractors, from the customer&apos;s list to signature. Built for Canada outside Quebec, priced in Canadian dollars.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-2">
              <h2 className="text-body-md font-semibold text-surface">{group.title}</h2>
              <ul className="flex flex-col">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-flex min-h-11 min-w-11 items-center text-body-md hover:text-surface">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Wrap>
      <Wrap className="flex flex-col gap-2 border-t border-night-line py-6 text-body-md sm:flex-row sm:justify-between">
        <span>{COPYRIGHT}</span>
        <span>{HOSTING_SHORT}</span>
      </Wrap>
    </footer>
  );
}

/** Every public page: the header, the page in `<main>`, the footer, inside the motion settings. */
export function SitePage({ children }: { children: ReactNode }) {
  return (
    <MotionRoot>
      <div className="overflow-x-clip bg-surface text-ink">
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </div>
    </MotionRoot>
  );
}
