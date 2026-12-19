import { HOSTING_APP, HOSTING_DATABASE } from "@/components/site/content";
import { PlanPicker, PlanTable } from "@/components/redesign/plans";
import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import type { BillingInterval } from "@/domain/billing";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "pricing"): same layout, classes and copy. */
export function Content({ interval = "month" }: { interval?: BillingInterval }) {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Pricing
          </p>
          <Words as="h1" className="h-page words" text="Plans priced in Canadian dollars." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            Every plan has every app feature. They differ in live agreements, AI imports and seats.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <PlanPicker interval={interval} />
          <PlanTable />
          <p className="muted" style={{ marginTop: "24px", fontSize: "14px" }}>
            {`${HOSTING_DATABASE} ${HOSTING_APP}`}
          </p>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
