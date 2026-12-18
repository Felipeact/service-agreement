import Link from "next/link";
import type { ReactNode } from "react";
import { FAQS, type Faq } from "@/components/site/content";
import { AgreementMock, ImportMock, PortalMock, ReportMock, ScheduleMock, YearBand } from "@/components/site/mock-ui";
import { FIELD_REPORTS, PLATFORM_CAPABILITIES, type PlatformCapability } from "@/components/site/platform";
import { ActionLink, Band, ClosingBand, Heading, PageOpening, SitePage } from "@/components/site/sheet/blocks";
import { DrawnTick, Drift, StaggerItem, StaggerList } from "@/components/site/sheet/effects";
import { FaqList } from "@/components/site/sheet/faq";
import { Settle } from "@/components/site/sheet/motion";

/** What Ask AI and the connections do, as built (CONTEXT.md, Ask AI, MCP server, Public REST API). */
export const CONNECTIONS = [
  { name: "Ask AI, in the app", text: "Ask about your agreements, customers and revenue, or have it set up a customer, a site and its equipment and start a draft. It never sends, signs, cancels or reprices. On every plan." },
  { name: "AI connection (MCP)", text: "Use Claude and other AI clients with your company's agreements. Team and Business plans." },
  { name: "API", text: "Read agreements, and add customers, sites and units from your own software. Team and Business plans." },
  { name: "E-signature and payments", text: "Customers sign on a page run by DocuSeal. Your subscription is billed through Stripe." },
] as const;

/** Questions about the platform as a whole: the shared site answers plus three about Field Reports (from its module page). */
export const PLATFORM_FAQS: readonly Faq[] = [
  ...FAQS.filter((faq) => ["Who is it for?", "Is it a field-service suite?", "Does my customer need an account?", "What file types can I import?", "Where is my data hosted?"].includes(faq.q)),
  { q: "Does a field report need an agreement behind it?", a: "No. Type the client and the units and you get the same locked, confirmed report. When there is a contract, picking it fills in the client, the site, the units and the month's checklist." },
  { q: "Can a technician talk instead of type?", a: "Yes. Pacts, the voice assistant, listens in the phone's browser, asks one question at a time and fills in the draft. It never saves or sends, and a number the technician did not say is dropped, not guessed. Each person has 20 minutes a day." },
  { q: "What can a technician see?", a: "Only their own reports and the contract details a report needs. Never prices or other people's work." },
];

/** The sample screen for each capability of the platform. */
const CAPABILITY_VISUALS: Record<string, ReactNode> = {
  import: <ImportMock />,
  price: <ScheduleMock />,
  review: <PortalMock />,
  sign: <AgreementMock />,
  renew: <YearBand className="[&_figcaption]:text-ink-2" />,
  "field-reports": <ReportMock />,
};

/** A short list of facts with ticks. */
function Points({ points }: { points: readonly string[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {points.map((point, index) => (
        <li key={point} className="flex items-start gap-2.5 text-[15px] text-ink">
          <DrawnTick delay={index * 0.15} />
          {point}
        </li>
      ))}
    </ul>
  );
}

/** The platform's parts as a sheet index on the Night opening: each line jumps to its section. They are in the order a deal moves. */
function SheetIndex() {
  const entries = [...PLATFORM_CAPABILITIES, FIELD_REPORTS];
  return (
    <nav aria-label="On this page" className="rounded-panel border border-night-line bg-night/80 p-2">
      <StaggerList as="ol" onLoad delay={0.6} className="flex flex-col">
        {entries.map((item, index) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.id} className="border-b border-night-line last:border-b-0">
              <a href={`#${item.id}`} className="flex min-h-14 items-center gap-4 rounded-control px-3 hover:bg-night-raised">
                <span aria-hidden="true" className="w-6 text-body-md font-semibold tabular-nums text-night-ink">{String(index + 1).padStart(2, "0")}</span>
                <Icon aria-hidden="true" className="size-5 shrink-0 text-action-glow" strokeWidth={1.8} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[15px] font-semibold text-surface">{item.name}</span>
                  <span className="truncate text-body-md text-night-ink">{item.summary}</span>
                </span>
              </a>
            </StaggerItem>
          );
        })}
      </StaggerList>
    </nav>
  );
}

/** One capability: what it is, its facts and its sample screen, the sides swapping each time. */
function Capability({ item, index }: { item: PlatformCapability; index: number }) {
  const isEven = index % 2 === 0;
  return (
    <Band id={item.id} tone={isEven ? "surface" : "ground"} label={item.name}>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={`flex flex-col gap-6 ${isEven ? "" : "lg:order-2"}`}>
          <p className="text-body-md font-semibold text-action">{item.name}</p>
          <Heading title={item.title} text={item.text} />
          <Points points={item.points} />
          {item.id === "field-reports" && (
            <Link href={item.href} className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-action underline-offset-4 hover:underline">
              See Field Reports
            </Link>
          )}
        </div>
        <Settle className="min-w-0">
          <Drift>{CAPABILITY_VISUALS[item.id]}</Drift>
        </Settle>
      </div>
    </Band>
  );
}

/** The platform overview (`/platform`): an index of the parts, then each part with its sample screen, Ask AI and questions. */
export function Content() {
  return (
    <SitePage>
      <PageOpening
        title="Everything a maintenance contract runs on"
        text="Equipment import, pricing and schedule, customer review, e-signature and renewals, with Field Reports for the work on site and Ask AI across all of it."
        aside={<SheetIndex />}
      >
        <ActionLink href="/register">Get started</ActionLink>
        <ActionLink href="/demo" tone="ghost">
          Try the demo
        </ActionLink>
      </PageOpening>
      {[...PLATFORM_CAPABILITIES, FIELD_REPORTS].map((item, index) => (
        <Capability key={item.id} item={item} index={index} />
      ))}
      <Band id="ask-ai" tone="night" label="Ask AI and connections">
        <Heading title="Ask AI and the tools around it" text="The assistant in the app, and the connections that carry your agreements into your own tools." onNight />
        <ul className="grid gap-4 sm:grid-cols-2">
          {CONNECTIONS.map((item, index) => (
            <li key={item.name} className="flex flex-col gap-2 rounded-[1.5rem] bg-deep-raised p-6 ring-1 ring-white/10 lg:p-8">
              <span className="eyebrow text-deep-ink">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="text-[20px] font-medium tracking-[-0.02em]">{item.name}</h3>
              <p className="text-[15px] leading-relaxed text-deep-ink">{item.text}</p>
            </li>
          ))}
        </ul>
      </Band>
      <Band tone="surface" label="Questions">
        <Heading title="Questions about the platform" />
        <FaqList items={PLATFORM_FAQS} />
      </Band>
      <ClosingBand title="Bring the next equipment list you're quoting." />
    </SitePage>
  );
}
