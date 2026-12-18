import { PlanCards } from "@/components/site/plan-cards";
import type { BillingInterval } from "@/domain/billing";
import { ActionLink, ClosingBand, FactRow, GradientFrame, Heading, SiteFooter, Wrap } from "@/components/site/sheet/blocks";
import { SiteHeader } from "@/components/site/sheet/header";
import { Arrive, MotionRoot, OpeningTitle } from "@/components/site/sheet/motion";
import { FACTS } from "./home-copy";
import { ModuleExplorer } from "./module-explorer";
import { SitePlanDrawing } from "./site-plan-drawing";
import { TradeList } from "./trade-list";

/**
 * The public front door in the redesign (SP-37): a gradient frame under the header with very large medium-weight type and
 * the estimator's roof drawn as a plan that turns into a priced takeoff, on a dark card. Then the facts as cards, the
 * product as a tabbed panel, the trades on a soft frame, the plans and a gradient closing band. `interval` is the plans'
 * monthly or annual price, from `?billing=`.
 */
export function Content({ interval = "month" }: { interval?: BillingInterval }) {
  return (
    <MotionRoot>
      <div className="overflow-x-clip bg-surface text-ink">
        <SiteHeader />
        <main>
          <GradientFrame under>
            <Wrap className="relative grid items-center gap-12 pt-16 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pt-24 lg:pb-28">
              <div className="flex flex-col gap-6">
                <OpeningTitle text="Walk the roof once. Sell the whole year." className="text-[52px] leading-[0.9] font-medium tracking-[-0.045em] text-balance sm:text-[80px] xl:text-[104px]" />
                <Arrive delay={0.35}>
                  <p className="max-w-[44ch] text-[18px] leading-[1.45] font-medium text-ink/70 sm:text-[20px]">
                    Turn your customer&apos;s equipment list into a priced maintenance agreement, send it for review, get it signed and let it renew. Built for heating and cooling, plumbing and electrical contractors.
                  </p>
                </Arrive>
                <Arrive delay={0.5} className="flex flex-col gap-3 sm:flex-row">
                  <ActionLink href="/register">Get started</ActionLink>
                  <ActionLink href="/demo" tone="ghost">
                    Try the demo
                  </ActionLink>
                </Arrive>
              </div>
              <Arrive delay={0.4} from="right" className="min-w-0 rounded-[1.5rem] bg-white/40 p-2 shadow-[0_40px_80px_-30px_rgba(3,7,18,0.35)] ring-1 ring-ink/5 backdrop-blur">
                <div className="rounded-[1.1rem] bg-night p-3 text-surface sm:p-5 sm:pr-8 sm:pb-10">
                  <SitePlanDrawing />
                </div>
              </Arrive>
            </Wrap>
          </GradientFrame>

          <section aria-label="What you can count on">
            <Wrap className="py-10">
              <FactRow facts={FACTS} />
            </Wrap>
          </section>

          <section>
            <Wrap className="flex flex-col gap-10 py-16 lg:py-24">
              <Heading eyebrow="The product" title="One agreement, from the list to the renewal" text="Every step works on the same record, so nothing is typed twice between the estimate, the contract and the field." />
              <ModuleExplorer />
            </Wrap>
          </section>

          <section className="mx-2 rounded-frame bg-ground">
            <Wrap className="flex flex-col gap-10 py-16 lg:py-24">
              <Heading eyebrow="Trades" title="Set up for the work you already do" />
              <TradeList />
            </Wrap>
          </section>

          <section id="pricing" className="scroll-mt-20">
            <Wrap className="flex flex-col gap-10 py-16 lg:py-24">
              <Heading eyebrow="Pricing" title="Plans priced in Canadian dollars" text="Every plan has every app feature. They differ in how many agreements are live at once, AI imports and seats." />
              <PlanCards interval={interval} />
            </Wrap>
          </section>

          <ClosingBand title="Bring the next equipment list you're quoting." />
        </main>
        <SiteFooter />
      </div>
    </MotionRoot>
  );
}
