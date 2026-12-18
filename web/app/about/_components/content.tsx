import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "about"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            About
          </p>
          <Words as="h1" className="h-page words" text="Built for the contractors who keep buildings running." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            {"Service Pacts does one job: from the customer's list to a signed recurring contract."}
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap two">
          <p className="eyebrow">
            What we believe
          </p>
          <div style={{ display: "grid", gap: "24px", fontSize: "20px", lineHeight: "1.5", color: "var(--ink2)" }}>
            <p style={{ margin: "0" }} className="rise">
              Maintenance agreements are the steadiest money a trade contractor has, and the slowest paperwork they do.
            </p>
            <p style={{ margin: "0" }} className="rise">
              We turn the list the customer already sent into a priced year, and keep it renewing.
            </p>
            <p style={{ margin: "0" }} className="rise">
              No dispatch, GPS or payroll. One job, done well.
            </p>
          </div>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
