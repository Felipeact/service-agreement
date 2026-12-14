import { FAQS } from "@/components/site/content";
import { PlanCards, PlanComparison } from "@/components/site/plan-cards";
import { Band, ClosingBand, Heading, PageOpening, SitePage } from "@/components/site/sheet/blocks";
import { BillingSwitch } from "@/components/site/sheet/effects";
import { FaqList } from "@/components/site/sheet/faq";
import { Settle } from "@/components/site/sheet/motion";
import { ANNUAL_DISCOUNT_PERCENT, type BillingInterval } from "@/domain/billing";

/** The pricing page (`/pricing`). The monthly or annual choice rides the address (`?billing=annual`), so the page stays a Server Component. */
export function Content({ interval = "month" }: { interval?: BillingInterval }) {
  const choices = [
    { key: "month", label: "Monthly", href: "/pricing" },
    { key: "year", label: `Annual, save ${ANNUAL_DISCOUNT_PERCENT}%`, href: "/pricing?billing=annual" },
  ] as const;
  return (
    <SitePage>
      <PageOpening title="Plans priced in Canadian dollars" text="Every plan has every app feature. Plans differ in how many agreements are live at once, AI imports, seats and the API and AI connection.">
        <BillingSwitch choices={choices} current={interval} />
      </PageOpening>
      <Band tone="ground" label="Plans">
        <Settle>
          <PlanCards interval={interval} />
        </Settle>
      </Band>
      <Band tone="surface" label="What each plan includes">
        <Heading title="What each plan includes" />
        <PlanComparison />
      </Band>
      <Band tone="ground" label="Billing questions">
        <Heading title="Billing questions" />
        <FaqList items={FAQS.filter((faq) => ["How does billing work?", "What is a live agreement?", "Do you charge per seat?", "Where is my data hosted?"].includes(faq.q))} />
      </Band>
      <ClosingBand title="Start with the plan that fits this year." text="You can change plans or cancel from the billing page at any time." />
    </SitePage>
  );
}
