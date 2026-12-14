import { PlanCards } from "@/components/site/plan-cards";
import { MockupFooter, MockupHeader } from "@/components/site/mockup-chrome";
import { LinkButton } from "@/components/ui/link-button";
import { FACTS } from "./concept-copy";
import { ModuleExplorer } from "./module-explorer";
import { SitePlanDrawing } from "./site-plan-drawing";
import { TradeList } from "./trade-list";

/** The drafting grid behind the Night hero and the closing band. */
const GRID = "bg-[linear-gradient(to_right,rgba(143,176,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(143,176,255,0.07)_1px,transparent_1px)] bg-[size:32px_32px]";

/**
 * Concept A, "Site plan" (after buildops.com): a full-bleed Night hero with heavy tight type and a drafting grid, the
 * estimator's roof drawn as a plan that turns into a priced takeoff, then the product as a tabbed panel, the trades as
 * large type, the plans and a closing band.
 */
export function ConceptSitePlan() {
  return (
    <div className="overflow-x-clip bg-surface text-ink">
      <MockupHeader />

      <section className={`bg-night text-surface ${GRID}`}>
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:px-8 lg:pt-20 lg:pb-28">
          <div className="flex flex-col gap-6">
            <h1 className="text-[44px] leading-[0.95] font-extrabold tracking-[-0.045em] sm:text-[64px] xl:text-[76px]">
              Walk the roof once. Sell the whole year.
            </h1>
            <p className="max-w-[46ch] text-[17px] leading-relaxed text-night-ink">
              Turn your customer&apos;s equipment list into a priced maintenance agreement, send it for review, get it signed and let it renew. Built for heating and cooling, plumbing and electrical contractors.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <LinkButton href="/register" variant="primary" className="h-12 lg:h-12 px-6 text-[15px]">
                Get started
              </LinkButton>
              <LinkButton href="/demo" className="h-12 lg:h-12 border-night-line bg-transparent px-6 text-[15px] text-surface hover:border-night-ink hover:bg-night-raised">
                Try the demo
              </LinkButton>
            </div>
          </div>
          <SitePlanDrawing />
        </div>
      </section>

      <section aria-label="What you can count on" className="border-b border-hairline">
        <ul className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-hairline px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:divide-x lg:px-8">
          {FACTS.map((fact) => (
            <li key={fact.title} className="flex flex-col gap-1 py-6 lg:px-6 lg:first:pl-0">
              <span className="text-[15px] font-semibold">{fact.title}</span>
              <span className="text-[13px] text-ink-2">{fact.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="flex max-w-3xl flex-col gap-4">
          <h2 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.04em] sm:text-[48px]">One agreement, from the list to the renewal</h2>
          <p className="max-w-[60ch] text-[16px] leading-relaxed text-ink-nav">Every step works on the same record, so nothing is typed twice between the estimate, the contract and the field.</p>
        </div>
        <ModuleExplorer />
      </section>

      <section className="bg-ground">
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <h2 className="max-w-3xl text-[34px] leading-[1.02] font-extrabold tracking-[-0.04em] sm:text-[48px]">Set up for the work you already do</h2>
          <TradeList />
        </div>
      </section>

      <section id="pricing" className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="flex max-w-3xl flex-col gap-4">
          <h2 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.04em] sm:text-[48px]">Plans priced in Canadian dollars</h2>
          <p className="text-[16px] leading-relaxed text-ink-nav">Every plan has every app feature. They differ in how many agreements are live at once, AI imports and seats.</p>
        </div>
        <PlanCards />
      </section>

      <section className={`bg-night text-surface ${GRID}`}>
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-4 py-20 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-28">
          <h2 className="max-w-4xl text-[40px] leading-[0.98] font-extrabold tracking-[-0.045em] sm:text-[64px]">Bring the next equipment list you&apos;re quoting.</h2>
          <LinkButton href="/register" variant="primary" className="h-12 lg:h-12 shrink-0 px-6 text-[15px]">
            Get started
          </LinkButton>
        </div>
      </section>

      <MockupFooter />
    </div>
  );
}
