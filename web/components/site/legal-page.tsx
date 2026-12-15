import type { ReactNode } from "react";
import type { LegalCopy } from "./legal-copy";
import { GRID, SitePage, Wrap } from "./sheet/blocks";
import { DraftingCursor, SectionIndex } from "./sheet/effects";
import { OpeningTitle } from "./sheet/motion";

export type LegalSection = { heading: string; body: readonly ReactNode[] };

/** The notice every legal page carries until a lawyer has reviewed the text. */
export const LEGAL_NOTICE = "Starter text, pending review by a lawyer";

/**
 * A legal page: a short Night opening with the starter-text notice, then the sections numbered down the page with an
 * index beside them on wide screens. The numbers are the sections' own, so a reader can cite one.
 */
export function LegalPage(copy: LegalCopy) {
  const anchor = (index: number) => `section-${index + 1}`;
  return (
    <SitePage>
      <section className={`relative bg-night text-surface ${GRID}`}>
        <DraftingCursor />
        <Wrap className="relative flex flex-col gap-5 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <OpeningTitle text={copy.title} className="text-[40px] leading-[0.98] font-extrabold tracking-[-0.045em] sm:text-[56px]" />
          <p className="max-w-[60ch] text-[17px] leading-relaxed text-night-ink">{copy.intro}</p>
          <p role="note" className="w-fit max-w-full rounded-control border border-night-line px-3 py-2 text-body-md font-medium text-surface">
            {LEGAL_NOTICE}. Last updated {copy.updated}.
          </p>
        </Wrap>
      </section>
      <section className="bg-surface">
        <Wrap className="grid gap-10 py-14 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:gap-16 lg:py-20">
          <nav aria-label="Sections" className="hidden pl-3 lg:block">
            <SectionIndex sections={copy.sections.map((section, index) => ({ id: anchor(index), label: section.heading }))} />
          </nav>
          <div className="flex max-w-[72ch] flex-col gap-10">
            {copy.sections.map((section, index) => (
              <div key={section.heading} id={anchor(index)} className="flex scroll-mt-24 flex-col gap-3">
                <h2 className="flex gap-3 text-[22px] leading-snug font-extrabold tracking-[-0.03em]">
                  <span className="text-line-strong tabular-nums">{index + 1}</span>
                  {section.heading}
                </h2>
                {section.body.map((paragraph, i) => (
                  <p key={i} className="text-body-lg leading-relaxed text-ink-nav">
                    {paragraph}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Wrap>
      </section>
    </SitePage>
  );
}
