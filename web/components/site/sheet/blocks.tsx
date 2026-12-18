import Link from "next/link";
import type { ReactNode } from "react";
import { COPYRIGHT, FOOTER_GROUPS, HOSTING_SHORT } from "@/components/site/content";
import { ProductMark } from "@/components/ui/product-mark";
import { SiteHeader } from "@/components/site/sheet/header";
import { Arrive, MotionRoot, OpeningTitle, Settle } from "@/components/site/sheet/motion";
import { RisingHeading } from "@/components/site/sheet/effects";

/** Kept for pages that still name it: the redesign has no drafting grid, so it adds nothing. */
export const GRID = "";

/** The width every section shares, with the side padding. */
export function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

/**
 * The redesign's gradient frame: inset 8px from the window with large rounded corners. The page's first frame tucks under the
 * sticky header (`under`), so the header's links sit on the gradient.
 */
export function GradientFrame({ children, className = "", under = false, as: Tag = "section", label }: { children: ReactNode; className?: string; under?: boolean; as?: "section" | "div"; label?: string }) {
  return (
    <Tag aria-label={label} className={`relative mx-2 overflow-hidden rounded-frame bg-radiant text-ink ring-1 ring-ink/5 ring-inset ${under ? "-mt-14 pt-14" : "my-2"} ${className}`}>
      {children}
    </Tag>
  );
}

/** A small mono label over a section title, like a part number. */
export function Eyebrow({ children, onDark = false }: { children: ReactNode; onDark?: boolean }) {
  return <p className={`eyebrow ${onDark ? "text-deep-ink" : "text-ink-2"}`}>{children}</p>;
}

/** A primary (dark pill), ghost (glass, on the gradient) or outline (white pill) button that is a link. Email and outside addresses are plain anchors. */
export function ActionLink({ href, children, tone = "primary" }: { href: string; children: ReactNode; tone?: "primary" | "ghost" | "outline" }) {
  const tones = {
    primary: "bg-ink text-surface shadow-[inset_0_2px_rgba(255,255,255,0.15)] hover:bg-ink/85",
    ghost: "bg-white/15 text-ink ring-1 ring-ink/15 ring-inset hover:bg-white/40",
    outline: "bg-surface text-ink ring-1 ring-ink/10 ring-inset hover:bg-ground",
  };
  const className = `inline-flex min-h-12 items-center justify-center rounded-full px-6 text-[15px] font-semibold transition-colors active:scale-[0.98] ${tones[tone]}`;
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
 * The opening of an inner page: the gradient frame under the header, the title in large medium-weight tight type, one
 * paragraph and its actions. `aside` takes the page's own drawing or sample on wide screens, on a frosted card.
 */
export function PageOpening({ title, text, children, aside }: { title: string; text: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <GradientFrame under>
      <Wrap className={`relative grid items-center gap-12 pt-16 pb-20 lg:pt-24 lg:pb-28 ${aside ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
        <div className="flex flex-col gap-6">
          <OpeningTitle text={title} className="max-w-[16ch] text-[44px] leading-[0.95] font-medium tracking-[-0.045em] text-balance sm:text-[64px] xl:text-[80px]" />
          <Arrive delay={0.35}>
            <p className="max-w-[48ch] text-[18px] leading-[1.45] font-medium text-ink/70 sm:text-[20px]">{text}</p>
          </Arrive>
          {children && (
            <Arrive delay={0.5} className="flex flex-col gap-3 sm:flex-row">
              {children}
            </Arrive>
          )}
        </div>
        {aside && (
          <Arrive delay={0.4} from="right" className="min-w-0 rounded-[1.5rem] bg-white/50 p-2 shadow-[0_40px_80px_-30px_rgba(3,7,18,0.35)] ring-1 ring-ink/5 backdrop-blur">
            <div className="overflow-hidden rounded-[1.1rem] bg-night ring-1 ring-ink/5">{aside}</div>
          </Arrive>
        )}
      </Wrap>
    </GradientFrame>
  );
}

/** A section heading in the redesign's voice: large, medium weight, tight, with an optional eyebrow and a line of plain text. */
export function Heading({ title, text, id, onNight = false, eyebrow }: { title: string; text?: string; id?: string; onNight?: boolean; eyebrow?: string }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {eyebrow && <Eyebrow onDark={onNight}>{eyebrow}</Eyebrow>}
      <RisingHeading id={id} text={title} className="max-w-[18ch] text-[36px] leading-none font-medium tracking-[-0.035em] text-balance sm:text-[52px] xl:text-[60px]" />
      {text && <p className={`max-w-[60ch] text-[17px] leading-relaxed ${onNight ? "text-deep-ink" : "text-ink-2"}`}>{text}</p>}
    </div>
  );
}

/** One band of a page. Surface and ground alternate; the dark band is a near-black frame inset from the window. */
export function Band({ children, tone = "surface", id, label }: { children: ReactNode; tone?: "surface" | "ground" | "night"; id?: string; label?: string }) {
  if (tone === "night") {
    return (
      <section id={id} aria-label={label} className="relative mx-2 my-2 scroll-mt-20 rounded-frame bg-deep text-surface">
        <Wrap className="relative flex flex-col gap-10 py-16 lg:py-24">{children}</Wrap>
      </section>
    );
  }
  return (
    <section id={id} aria-label={label} className={`relative scroll-mt-20 ${tone === "ground" ? "mx-2 rounded-frame bg-ground" : "bg-surface"}`}>
      <Wrap className="relative flex flex-col gap-10 py-16 lg:py-24">{children}</Wrap>
    </section>
  );
}

/** Facts set side by side, each on a soft card, where other sites put ratings and logos. */
export function FactRow({ facts }: { facts: readonly { title: string; text: string }[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {facts.map((fact) => (
        <li key={fact.title} className="flex flex-col gap-1 rounded-2xl bg-surface p-5 ring-1 ring-ink/5 shadow-card">
          <span className="text-[15px] font-semibold">{fact.title}</span>
          <span className="text-body-md text-ink-2">{fact.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Titled points as bento cards: each settles into place as it comes into view and lifts a little under a pointer. */
export function RuledList({ items, columns = 3 }: { items: readonly { title: string; text: string }[]; columns?: 2 | 3 }) {
  return (
    <ul className={`grid gap-4 sm:grid-cols-2 ${columns === 3 ? "lg:grid-cols-3" : ""}`}>
      {items.map((item, index) => (
        <li key={item.title} className="flex">
          <Settle delay={(index % columns) * 0.08} className="flex w-full flex-col gap-2 rounded-[1.5rem] bg-surface p-6 ring-1 ring-ink/5 shadow-card transition-shadow duration-300 hover:shadow-panel lg:p-8">
            <span className="eyebrow text-ink-2">{String(index + 1).padStart(2, "0")}</span>
            <h3 className="text-[20px] leading-snug font-medium tracking-[-0.02em]">{item.title}</h3>
            <p className="text-[15px] leading-relaxed text-ink-2">{item.text}</p>
          </Settle>
        </li>
      ))}
    </ul>
  );
}

/** The closing band: a gradient frame with one large line and its action. */
export function ClosingBand({ title, text, href = "/register", action = "Get started", children }: { title: string; text?: string; href?: string; action?: string; children?: ReactNode }) {
  return (
    <GradientFrame>
      <Wrap className="relative flex flex-col items-start gap-8 py-20 lg:py-28">
        <Settle className="flex max-w-4xl flex-col gap-4">
          <RisingHeading text={title} className="max-w-[18ch] text-[40px] leading-[0.95] font-medium tracking-[-0.045em] text-balance sm:text-[64px]" />
          {text && <p className="max-w-[56ch] text-[18px] font-medium text-ink/70">{text}</p>}
        </Settle>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <ActionLink href={href}>{action}</ActionLink>
          {children}
        </div>
      </Wrap>
    </GradientFrame>
  );
}

/** The public footer: a soft frame with the three link groups of the site under mono labels, and the hosting line. */
export function SiteFooter() {
  return (
    <footer className="mx-2 mb-2 rounded-frame bg-ground text-ink-2 ring-1 ring-ink/5 ring-inset">
      <Wrap className="grid gap-10 py-14 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-3">
          <Link href="/" className="flex min-h-11 w-fit items-center gap-2.5 text-ink">
            <ProductMark className="size-7" />
            <span className="text-[17px] font-bold tracking-[-0.02em]">Service Pacts</span>
          </Link>
          <p className="max-w-[40ch] text-body-md leading-relaxed">Recurring service agreements for trade contractors, from the customer&apos;s list to signature. Built for Canada outside Quebec, priced in Canadian dollars.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-2">
              <h2 className="eyebrow text-ink-2">{group.title}</h2>
              <ul className="flex flex-col">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-flex min-h-11 min-w-11 items-center text-body-md font-medium text-ink hover:text-ink-2">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Wrap>
      <Wrap className="flex flex-col gap-2 border-t border-ink/10 py-6 text-body-md sm:flex-row sm:justify-between">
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
