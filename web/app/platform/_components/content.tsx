import Link from "next/link";
import type { ReactNode } from "react";
import { FAQS, type Faq } from "@/components/site/content";
import { AgreementMock, AssistantMock, BoardMock, ImportMock, PortalMock, ScheduleMock, YearBand } from "@/components/site/mock-ui";
import { MockupFooter, MockupHeader } from "@/components/site/mockup-chrome";
import { FaqList } from "@/components/site/sections";
import { FIELD_REPORTS, PLATFORM_CAPABILITIES, type PlatformCapability } from "@/components/site/platform";
import { LinkButton } from "@/components/ui/link-button";

/** The sample screen beside each capability. */
const VISUALS: Record<string, ReactNode> = {
  import: <ImportMock />,
  price: <ScheduleMock />,
  review: <PortalMock />,
  sign: <AgreementMock />,
  renew: <YearBand className="[&_figcaption]:text-ink-2" />,
};

/** The sticky index on wide screens: every block of the page, in order. */
const INDEX = [...PLATFORM_CAPABILITIES.map((item) => ({ id: item.id, name: item.name })), { id: FIELD_REPORTS.id, name: FIELD_REPORTS.name }, { id: "ask-ai", name: "Ask AI and connections" }];

/** What Ask AI and the connections do, as built (CONTEXT.md, Ask AI, MCP server, Public REST API). */
const CONNECTIONS = [
  { name: "Ask AI, in the app", text: "Ask about your agreements, customers and revenue, or have it set up a customer, a site and its equipment and start a draft. It never sends, signs, cancels or reprices. On every plan." },
  { name: "AI connection (MCP)", text: "Use Claude and other AI clients with your company's agreements. Team and Business plans." },
  { name: "API", text: "Read agreements, and add customers, sites and units from your own software. Team and Business plans." },
  { name: "E-signature and payments", text: "Customers sign on a page run by DocuSeal. Your subscription is billed through Stripe." },
] as const;

/** Questions about the platform as a whole: the shared site answers plus three about Field Reports (from its module page). */
const PLATFORM_FAQS: readonly Faq[] = [
  ...FAQS.filter((faq) => ["Who is it for?", "Is it a field-service suite?", "Does my customer need an account?", "What file types can I import?", "Where is my data hosted?"].includes(faq.q)),
  { q: "Does a field report need an agreement behind it?", a: "No. Type the client and the units and you get the same locked, confirmed report. When there is a contract, picking it fills in the client, the site, the units and the month's checklist." },
  { q: "Can a technician talk instead of type?", a: "Yes. Pacts, the voice assistant, listens in the phone's browser, asks one question at a time and fills in the draft. It never saves or sends, and a number the technician did not say is dropped, not guessed. Each person has 20 minutes a day." },
  { q: "What can a technician see?", a: "Only their own reports and the contract details a report needs. Never prices or other people's work." },
];

/** One capability block: what it is, three facts and its sample screen. */
function CapabilityBlock({ item, visual }: { item: PlatformCapability; visual: ReactNode }) {
  const Icon = item.icon;
  return (
    <article id={item.id} className="grid scroll-mt-24 items-center gap-8 border-t border-hairline py-14 first:border-t-0 first:pt-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:gap-12">
      <div className="flex flex-col gap-4">
        <p className="flex items-center gap-2.5 text-[14px] font-semibold text-action">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-control bg-action-tint">
            <Icon className="size-[18px]" strokeWidth={1.8} />
          </span>
          {item.name}
        </p>
        <h2 className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.035em] text-ink sm:text-[34px]">{item.title}</h2>
        <p className="max-w-[52ch] text-[16px] leading-relaxed text-ink-nav">{item.text}</p>
        <ul className="flex flex-col gap-2 border-t border-hairline pt-4">
          {item.points.map((point) => (
            <li key={point} className="flex items-center gap-2.5 text-[14px] font-medium text-ink">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-action" />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">{visual}</div>
    </article>
  );
}

/**
 * `/platform`, the platform overview (after buildops.com/platform): what every part of Service Pacts does, from the
 * equipment list to the renewal, with Field reports as the add-on module and the AI and connections it sits on.
 */
export function Content() {
  const FieldIcon = FIELD_REPORTS.icon;
  return (
    <div className="overflow-x-clip bg-surface text-ink">
      <MockupHeader active="/platform" />

      <section className="bg-ground bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.10),transparent_55%)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:px-8 lg:pt-14 lg:pb-24">
          <div className="flex flex-col gap-6">
            <nav aria-label="Breadcrumb">
              <ol className="flex items-center gap-2 text-[14px] text-ink-2">
                <li>
                  <Link href="/" className="inline-flex min-h-11 min-w-11 items-center hover:text-ink">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="font-medium text-ink">
                  Platform
                </li>
              </ol>
            </nav>
            <h1 className="text-[40px] leading-[1] font-extrabold tracking-[-0.045em] sm:text-[56px]">Everything a maintenance contract runs on</h1>
            <p className="max-w-[48ch] text-[17px] leading-relaxed text-ink-nav">
              From the customer&apos;s equipment list to a signed contract that renews on time, and the field reports your technicians finish on site. One record from the first quote to the last visit.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <LinkButton href="/register" variant="primary" className="h-12 px-6 text-[15px] lg:h-12">
                Get started
              </LinkButton>
              <LinkButton href="/demo" className="h-12 px-6 text-[15px] lg:h-12">
                Try the demo
              </LinkButton>
            </div>
          </div>
          <BoardMock />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14 lg:px-8 lg:py-24">
        <nav aria-label="On this page" className="hidden lg:block">
          <ol className="sticky top-24 flex flex-col border-l border-hairline">
            {INDEX.map((entry) => (
              <li key={entry.id}>
                <a href={`#${entry.id}`} className="-ml-px flex min-h-11 items-center border-l-2 border-transparent pl-4 text-[14px] font-medium text-ink-2 hover:border-action hover:text-ink">
                  {entry.name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex min-w-0 flex-col">
          <div className="flex max-w-3xl flex-col gap-3 pb-12">
            <h2 className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[40px]">Service agreements, from list to renewal</h2>
            <p className="text-[16px] leading-relaxed text-ink-nav">Five parts, one agreement. Each step picks up what the last one made, so nothing is typed twice.</p>
          </div>
          {PLATFORM_CAPABILITIES.map((item) => (
            <CapabilityBlock key={item.id} item={item} visual={VISUALS[item.id]} />
          ))}
        </div>
      </section>

      <section id={FIELD_REPORTS.id} className="scroll-mt-16 bg-night text-surface">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:px-8 lg:py-24">
          <div className="flex flex-col gap-5">
            <p className="flex flex-wrap items-center gap-3 text-[14px] font-semibold">
              <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-control bg-action text-surface">
                <FieldIcon className="size-[18px]" strokeWidth={1.8} />
              </span>
              {FIELD_REPORTS.name}
              <span className="rounded-full border border-night-line px-2.5 py-0.5 text-[12px] font-semibold text-night-ink">Add-on module, or on its own</span>
            </p>
            <h2 className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px]">{FIELD_REPORTS.title}</h2>
            <p className="max-w-[54ch] text-[16px] leading-relaxed text-night-ink">{FIELD_REPORTS.text}</p>
            <ul className="grid gap-x-6 gap-y-2 border-t border-night-line pt-5 sm:grid-cols-2">
              {FIELD_REPORTS.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[14px] font-medium">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-action-glow" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <LinkButton href={FIELD_REPORTS.href} variant="primary" className="h-12 px-6 text-[15px] lg:h-12">
                Explore Field Reports
              </LinkButton>
            </div>
          </div>
          <AssistantMock />
        </div>
      </section>

      <section id="ask-ai" className="scroll-mt-16 bg-ground">
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="flex max-w-3xl flex-col gap-3">
            <h2 className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[40px]">Ask AI and the tools around it</h2>
            <p className="text-[16px] leading-relaxed text-ink-nav">AI that works on your own records, and connections for the software you already use.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CONNECTIONS.map((item) => (
              <li key={item.name} className="flex flex-col gap-2 rounded-card border border-hairline bg-surface p-5">
                <h3 className="text-[16px] font-bold tracking-[-0.01em]">{item.name}</h3>
                <p className="text-[14px] leading-relaxed text-ink-nav">{item.text}</p>
              </li>
            ))}
          </ul>
          <Link href="/developers" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-action underline-offset-4 hover:underline">
            Read the API and AI connection guide
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-3">
          <h2 className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[40px]">One job, done all the way</h2>
          <p className="max-w-[46ch] text-[16px] leading-relaxed text-ink-nav">Service Pacts is not a field-service suite. It has no dispatch, GPS or payroll. It takes a maintenance contract from the customer&apos;s list to a signed agreement that renews, and records the work done under it.</p>
        </div>
        <FaqList items={PLATFORM_FAQS} />
      </section>

      <section className="bg-night text-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-20">
          <h2 className="max-w-2xl text-[32px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px]">See it with the next equipment list you quote.</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton href="/register" variant="primary" className="h-12 px-6 text-[15px] lg:h-12">
              Get started
            </LinkButton>
            <LinkButton href="/pricing" className="h-12 border-night-line bg-transparent px-6 text-[15px] text-surface hover:border-night-ink hover:bg-night-raised lg:h-12">
              See pricing
            </LinkButton>
          </div>
        </div>
      </section>

      <MockupFooter />
    </div>
  );
}
