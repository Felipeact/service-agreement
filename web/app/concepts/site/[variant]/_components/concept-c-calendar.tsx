import Link from "next/link";
import { STEPS, TRADE_PAGES } from "@/components/site/content";
import { PlanCards } from "@/components/site/plan-cards";
import { MockupFooter, MockupHeader } from "@/components/site/mockup-chrome";
import { LinkButton } from "@/components/ui/link-button";
import { YearGrid } from "./year-grid";

/**
 * Concept C, "Calendar" (both references blended): a light, editorial page whose hero is the product's own artefact, the
 * 12-month visit grid of one building, filling in once. Then the six steps beside a sticky heading, the trades, plans
 * and a closing line.
 */
export function ConceptCalendar() {
  return (
    <div className="overflow-x-clip bg-ground text-ink">
      <MockupHeader />

      <section className="bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.10),transparent_60%)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 pt-14 pb-20 sm:px-6 lg:px-8 lg:pt-20 lg:pb-28">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-14">
            <h1 className="text-[42px] leading-[1] font-extrabold tracking-[-0.045em] sm:text-[60px] lg:text-[68px]">Twelve months of service, on one signed page.</h1>
            <div className="flex flex-col gap-6">
              <p className="text-[17px] leading-relaxed text-ink-nav">Price every visit of the year from your customer&apos;s equipment list, send it for review, and get it signed. When the term ends, it renews.</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <LinkButton href="/register" variant="primary" className="h-12 lg:h-12 px-6 text-[15px]">
                  Get started
                </LinkButton>
                <LinkButton href="/demo" className="h-12 lg:h-12 px-6 text-[15px]">
                  Try the demo
                </LinkButton>
              </div>
            </div>
          </div>
          <YearGrid />
        </div>
      </section>

      <section className="border-t border-hairline bg-surface">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20 lg:px-8 lg:py-28">
          <div className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
            <h2 className="text-[34px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px]">How a deal moves</h2>
            <p className="max-w-[40ch] text-[16px] leading-relaxed text-ink-nav">Six steps, always in this order. Two of them run on their own, and your customer never needs an account.</p>
            <Link href="/product" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-action underline-offset-4 hover:underline">
              Read the product tour
            </Link>
          </div>
          <ol className="flex flex-col">
            {STEPS.map((step) => (
              <li key={step.n} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 border-t border-hairline py-8 first:border-t-0 first:pt-0 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
                <span aria-hidden="true" className="text-[36px] leading-none font-extrabold tracking-[-0.05em] text-action sm:text-[48px]">
                  {step.n}
                </span>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="text-[20px] font-bold tracking-[-0.02em]">{step.title}</h3>
                    <span className="rounded-full bg-board px-2.5 py-0.5 text-[12px] font-semibold text-ink-2">{step.who}</span>
                  </div>
                  <p className="text-[16px] font-semibold text-ink">{step.summary}</p>
                  <p className="max-w-[58ch] text-[15px] leading-relaxed text-ink-nav">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-hairline">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <h2 className="max-w-2xl text-[34px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px]">Your trade&apos;s equipment, already listed</h2>
          <ul className="grid gap-px overflow-hidden rounded-panel border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
            {TRADE_PAGES.map((trade) => (
              <li key={trade.code} className="flex flex-col gap-3 bg-surface p-6">
                <div className="flex flex-col gap-1">
                  <h3 className="text-[18px] font-bold tracking-[-0.02em]">{trade.name}</h3>
                  <span className="text-[13px] font-medium text-ink-2">{trade.count ?? trade.status}</span>
                </div>
                <ul className="flex flex-col gap-1.5 text-[14px] text-ink-nav">
                  {trade.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="pricing" className="border-t border-hairline bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <h2 className="max-w-2xl text-[34px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px]">Plans in Canadian dollars</h2>
          <PlanCards />
        </div>
      </section>

      <section className="border-t border-hairline">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-20 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-24">
          <h2 className="max-w-2xl text-[32px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px]">Put next year&apos;s visits under contract.</h2>
          <LinkButton href="/register" variant="primary" className="h-12 lg:h-12 shrink-0 px-6 text-[15px]">
            Get started
          </LinkButton>
        </div>
      </section>

      <MockupFooter />
    </div>
  );
}
