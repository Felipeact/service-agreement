import { ABOUT_PRINCIPLES } from "@/components/site/company-copy";
import { ActionLink, Band, ClosingBand, Heading, PageOpening, RuledList, SitePage } from "@/components/site/sheet/blocks";
import { ReadAlong } from "@/components/site/sheet/effects";

/** The about page (`/about`). Honest about stage: no customers, results or team claims that do not exist. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="Service quotes should not live in spreadsheets." text="Service Pacts is a small, focused product for trade contractors who sell recurring service. It is built by Felipe Viana and is in active development." />
      <Band tone="surface" label="Why it exists">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Heading title="Why it exists" />
          <div className="flex max-w-[62ch] flex-col gap-5">
            <ReadAlong className="text-[22px] leading-snug font-semibold tracking-[-0.01em] text-ink" text="A recurring service agreement starts as a customer's list, usually a messy spreadsheet or a PDF. It then becomes a quote, a Word document, a pile of emails and, if it goes well, a signature. Every step is manual and any step can stall without anyone noticing." />
            <ReadAlong className="text-[22px] leading-snug font-semibold tracking-[-0.01em] text-ink" text="This product keeps the whole path in one place: import, price, send, follow up, sign and renew. It is aimed at small and mid-sized shops that do not want a full field-service suite." />
          </div>
        </div>
      </Band>
      <Band tone="ground" label="What we hold to">
        <Heading title="What we hold to" />
        <RuledList items={ABOUT_PRINCIPLES.map(([title, text]) => ({ title, text }))} />
      </Band>
      <Band tone="surface" label="Where we are">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-4">
            <h2 className="text-headline-lg font-extrabold tracking-[-0.035em]">Where we are</h2>
            <p className="max-w-[56ch] text-body-lg leading-relaxed text-ink-nav">The import, the agreement builder, the customer review page, e-signature and the automations are built and tested. We have no customers yet, so this site shows no quotes, logos or results. We are looking for the first contractors to shape it with.</p>
          </div>
          <div className="flex flex-col gap-4">
            <h2 className="text-headline-lg font-extrabold tracking-[-0.035em]">Where it works</h2>
            <p className="max-w-[56ch] text-body-lg leading-relaxed text-ink-nav">Canada outside Quebec at launch, in Canadian dollars. Quebec has its own e-signature framework and language rules and comes later.</p>
          </div>
        </div>
      </Band>
      <ClosingBand title="Want to shape it with us?" text="Create a workspace, or write to us about your trade and the lists you quote from.">
        <ActionLink href="/contact" tone="ghost">
          Write to us
        </ActionLink>
      </ClosingBand>
    </SitePage>
  );
}
