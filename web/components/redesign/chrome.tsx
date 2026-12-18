import Link from "next/link";
import type { ReactNode } from "react";
import { COPYRIGHT } from "@/components/site/content";
import { LogoMark } from "./logo";
import { RedesignMotion } from "./motion";

/** The public site chrome from the approved redesign mockup (docs/redesign-mockup). */

/** The public pages' links, in the mockup's order (header, phone drawer and footer). */
export const PUB_NAV = [
  { href: "/platform", label: "Platform" },
  { href: "/product", label: "Product" },
  { href: "/demo", label: "Demo" },
  { href: "/trades", label: "Trades" },
  { href: "/pricing", label: "Pricing" },
  { href: "/modules/technical-reports", label: "Field Reports" },
] as const;

const FOOTER_COLUMNS = [
  { title: "Product", links: PUB_NAV },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/faq", label: "FAQ" },
      { href: "/developers", label: "API and AI" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
      { href: "/security", label: "Security" },
    ],
  },
] as const;

/** The public footer from the approved mockup: a gradient frame with the closing call to action, then the link columns. */
export function SiteFooter({ cta = "Bring the next equipment list you're quoting." }: { cta?: string }) {
  return (
    <footer className="pub">
      <div className="wrap">
        <div className="cta">
          <p className="eyebrow">Get started</p>
          <h2 className="h-sec">{cta}</h2>
          <p style={{ margin: "0", maxWidth: "48ch", color: "rgba(3,7,18,.7)", fontSize: "17px" }}>Every plan has every app feature. Start with your own list and see the priced agreement.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <Link className="btn dark" href="/register">
              Get started
            </Link>
            <Link className="btn glass" href="/demo">
              Watch the demo
            </Link>
          </div>
        </div>
        <div className="cols">
          <div>
            <Link className="logo" href="/">
              <LogoMark />
              Service Pacts
            </Link>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h4>{column.title}</h4>
              {column.links.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <p className="copy">{COPYRIGHT}</p>
      </div>
    </footer>
  );
}

/** Every page of the redesign: the mockup's stylesheet applies inside `.rd`, and its motion runs over it. */
export function RedesignPage({ children }: { children: ReactNode }) {
  return (
    <div className="rd">
      {children}
      <RedesignMotion />
    </div>
  );
}
