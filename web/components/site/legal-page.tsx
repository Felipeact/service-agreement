import Link from "next/link";
import type { ReactNode } from "react";
import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";
import type { LegalCopy } from "./legal-copy";

export type LegalSection = { heading: string; body: readonly ReactNode[] };

/** The notice every legal page carries until a lawyer has reviewed the text. */
export const LEGAL_NOTICE = "Starter text, pending review by a lawyer";

/**
 * A legal page in the approved redesign mockup's layout (docs/redesign-mockup, page "terms"): the hero with the "Legal"
 * eyebrow, then the numbered section links beside the text. The wording is the real legal copy, as the mockup asks.
 */
export function LegalPage(copy: LegalCopy) {
  const anchor = (index: number) => `section-${index + 1}`;
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">Legal</p>
          <Words as="h1" className="h-page words" text={copy.title} />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            {copy.intro}
          </p>
          <p role="note" className="muted rise" style={{ "--d": ".4s", margin: "16px 0 0" }}>
            {LEGAL_NOTICE}. Last updated {copy.updated}.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap two">
          <nav aria-label="Sections" style={{ display: "grid", gap: "4px", alignContent: "start", position: "sticky", top: "24px" }}>
            {copy.sections.map((section, index) => (
              <Link
                key={section.heading}
                href={`#${anchor(index)}`}
                style={{ textDecoration: "none", color: "var(--ink2)", minHeight: "36px", display: "flex", alignItems: "center" }}
              >
                {index + 1}. {section.heading}
              </Link>
            ))}
          </nav>
          <div className="legal">
            {copy.sections.map((section, index) => (
              <div key={section.heading} id={anchor(index)} style={{ scrollMarginTop: "24px" }}>
                <h2>{section.heading}</h2>
                {section.body.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
      </main>
      <SiteFooter cta="Questions about this page? Write to us." />
    </RedesignPage>
  );
}
