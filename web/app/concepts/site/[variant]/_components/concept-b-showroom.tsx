import Link from "next/link";
import { BoardMock, PortalMock, ReportMock } from "@/components/site/mock-ui";
import { PlanCards } from "@/components/site/plan-cards";
import { FaqList } from "@/components/site/sections";
import { MockupFooter, MockupHeader } from "@/components/site/mockup-chrome";
import { LinkButton } from "@/components/ui/link-button";
import { FACTS } from "./concept-copy";
import { ConnectionHub } from "./connection-hub";
import { StepCarousel } from "./step-carousel";

const PATHS = [
  {
    title: "Service agreements",
    text: "Quote recurring maintenance from the customer's equipment list, send it for review and signature, and keep every contract renewing on time.",
    href: "/product",
    action: "Explore service agreements",
    visual: <BoardMock />,
  },
  {
    title: "Field Reports",
    text: "Technicians finish the service report on a phone before they leave, signed on site or confirmed from a link. Use it with agreements or on its own.",
    href: "/modules/technical-reports",
    action: "Explore Field Reports",
    visual: <ReportMock />,
  },
] as const;

/** A centred section heading, the one heading style the whole concept uses. */
function Heading({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 text-center">
      <h2 className="text-[30px] leading-tight font-semibold tracking-[-0.035em] text-ink sm:text-[38px]">{title}</h2>
      {text && <p className="text-[16px] leading-relaxed text-ink-2">{text}</p>}
    </div>
  );
}

/**
 * Concept B, "Showroom" (after servicetitan.com): a white page led by an inset, rounded Night hero card, plain facts where
 * other sites show ratings, two product paths, the six steps as a carousel, the tools it connects to, plans and questions.
 */
export function ConceptShowroom() {
  return (
    <div className="overflow-x-clip bg-surface text-ink">
      <MockupHeader />

      <div className="px-3 pt-3 sm:px-5 sm:pt-5">
        <section className="mx-auto max-w-[88rem] overflow-hidden rounded-[28px] bg-night text-surface">
          <div className="grid items-center gap-12 px-6 py-14 sm:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-16 lg:py-20">
            <div className="flex flex-col gap-7">
              <h1 className="text-[38px] leading-[1.05] font-semibold tracking-[-0.045em] sm:text-[52px]">Maintenance agreements your customers can sign today</h1>
              <p className="max-w-[44ch] text-[17px] leading-relaxed text-night-ink">For heating and cooling, plumbing and electrical contractors in Canada. Quote from the equipment list, send one link, and get a signed contract back.</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <LinkButton href="/register" variant="primary" className="h-[52px] lg:h-[52px] px-7 text-[16px]">
                  Get started
                </LinkButton>
                <LinkButton href="/demo" className="h-[52px] lg:h-[52px] border-night-line bg-transparent px-7 text-[16px] text-surface hover:border-night-ink hover:bg-night-raised">
                  Try the demo
                </LinkButton>
              </div>
            </div>
            <div className="relative min-w-0 lg:pl-8">
              <div aria-hidden="true" className="absolute -inset-8 rounded-full bg-action/25 blur-3xl" />
              <PortalMock className="relative [&_figcaption]:text-night-ink" />
            </div>
          </div>
          <ul className="grid grid-cols-1 gap-px border-t border-night-line bg-night-line sm:grid-cols-2 lg:grid-cols-4">
            {FACTS.map((fact) => (
              <li key={fact.title} className="flex flex-col gap-0.5 bg-night px-6 py-5 sm:px-12 lg:px-8">
                <span className="text-[14px] font-semibold">{fact.title}</span>
                <span className="text-[13px] text-night-ink">{fact.text}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <Heading title="Built for the work that comes back every season" />
        <div className="grid gap-8 md:grid-cols-2">
          {PATHS.map((path) => (
            <article key={path.title} className="flex flex-col overflow-hidden rounded-[20px] border border-hairline bg-surface shadow-card">
              <div className="flex min-h-[20rem] items-center bg-ground p-6 sm:p-8">
                <div className="w-full min-w-0">{path.visual}</div>
              </div>
              <div className="flex flex-1 flex-col gap-4 p-6 sm:p-8">
                <h3 className="text-[26px] font-semibold tracking-[-0.03em]">{path.title}</h3>
                <p className="flex-1 text-[16px] leading-relaxed text-ink-nav">{path.text}</p>
                <Link href={path.href} className="flex min-h-14 items-center justify-center rounded-control border-2 border-ink text-[16px] font-semibold transition-colors hover:bg-ink hover:text-surface">
                  {path.action}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-12 px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <Heading title="From the equipment list to a signed contract" text="Six steps, the same for every agreement. Your customer only ever opens a link." />
        <StepCarousel />
      </section>

      <section className="bg-ground">
        <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <Heading title="Works with the tools around it" text="The AI connection and the API come with the Team and Business plans." />
          <ConnectionHub />
        </div>
      </section>

      <section id="pricing" className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <Heading title="Simple plans, in Canadian dollars" text="Every feature on every plan. Pick by how many agreements you have out at once." />
        <PlanCards />
      </section>

      <section className="mx-auto flex max-w-3xl flex-col gap-10 px-4 pb-20 sm:px-6 lg:pb-28">
        <Heading title="Questions contractors ask" />
        <FaqList />
      </section>

      <div className="px-3 pb-3 sm:px-5 sm:pb-5">
        <section className="mx-auto flex max-w-[88rem] flex-col items-center gap-6 rounded-[28px] bg-action px-6 py-16 text-center text-surface sm:py-20">
          <h2 className="max-w-2xl text-[32px] leading-tight font-semibold tracking-[-0.04em] sm:text-[44px]">Send your first agreement this week</h2>
          <LinkButton href="/register" className="h-[52px] lg:h-[52px] border-0 bg-surface px-8 text-[16px] text-ink hover:bg-action-tint">
            Get started
          </LinkButton>
        </section>
      </div>

      <MockupFooter />
    </div>
  );
}
