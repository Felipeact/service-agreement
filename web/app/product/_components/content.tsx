import type { ReactNode } from "react";
import { STEPS } from "@/components/site/content";
import { AgreementMock, EmailMock, ImportMock, PortalMock, ScheduleMock, YearBand } from "@/components/site/mock-ui";
import { ActionLink, ClosingBand, PageOpening, SitePage } from "@/components/site/sheet/blocks";
import { Drift, ReadingRail, StepNumber } from "@/components/site/sheet/effects";
import { Settle } from "@/components/site/sheet/motion";

/** The sample screen for each of the six steps of a deal, in order. */
const STEP_VISUALS: readonly ReactNode[] = [<ImportMock key="import" />, <ScheduleMock key="build" />, <EmailMock key="send" />, <PortalMock key="decide" />, <AgreementMock key="sign" />, <YearBand key="renew" className="[&_figcaption]:text-ink-2" />];

/** How a deal moves (`/product`): the six steps of a deal, each with who acts and the screen it happens on. */
export function Content() {
  return (
    <SitePage>
      <PageOpening title="From the customer's list to a signed contract" text="Six steps, one record. The estimator imports and prices, the customer decides and signs, and the renewal comes round on its own.">
        <ActionLink href="/register">Get started</ActionLink>
        <ActionLink href="/demo" tone="ghost">
          Try the demo
        </ActionLink>
      </PageOpening>
      <section aria-label="How a deal moves" className="bg-surface">
        <ol className="relative mx-auto ml-4 flex max-w-7xl flex-col pr-4 pl-6 sm:ml-6 sm:pr-6 sm:pl-10 lg:mx-auto lg:pr-8 lg:pl-14">
          <ReadingRail />
          {STEPS.map((step, index) => (
            <li key={step.n} className="grid items-center gap-8 border-b border-hairline py-16 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 lg:py-24">
              <Settle className={`flex flex-col gap-5 ${index % 2 === 1 ? "lg:order-2" : ""}`}>
                <div className="flex items-baseline gap-4">
                  <StepNumber n={step.n} />
                  <span className="rounded-full bg-board px-3 py-1 text-body-md font-semibold text-ink-nav">{step.who}</span>
                </div>
                <h2 className="text-[32px] leading-[1.02] font-extrabold tracking-[-0.04em] sm:text-[44px]">
                  <span className="sr-only">Step {step.n}: </span>
                  {step.title}
                </h2>
                <p className="text-[19px] leading-snug font-semibold">{step.summary}</p>
                <p className="max-w-[56ch] text-body-lg leading-relaxed text-ink-nav">{step.detail}</p>
              </Settle>
              <Settle className="min-w-0" delay={0.15}>
                <Drift distance={30}>{STEP_VISUALS[index]}</Drift>
              </Settle>
            </li>
          ))}
        </ol>
      </section>
      <ClosingBand title="See it with your own list." text="Create a workspace and import the next list a customer sends you.">
        <ActionLink href="/demo" tone="ghost">
          Try the demo
        </ActionLink>
      </ClosingBand>
    </SitePage>
  );
}
