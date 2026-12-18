import { HOSTING_APP, HOSTING_DATABASE } from "@/components/site/content";
import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "faq"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            FAQ
          </p>
          <Words as="h1" className="h-page words" text="Questions, answered plainly." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            If yours is not here, write to us from the contact page and a person answers.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap two">
          <p className="eyebrow">
            General
          </p>
          <div className="faq">
            <details open>
              <summary>
                Who is it for?
              </summary>
              <p>
                Owners, estimators and office managers at trade contractors that service things on a recurring schedule: heating, cooling and mechanical first, then plumbing, electrical and others.
              </p>
            </details>
            <details>
              <summary>
                Is it a field-service suite?
              </summary>
              <p>
                {"No. It has no dispatch, GPS or payroll. It does one job, from the customer's list to a signed recurring contract."}
              </p>
            </details>
            <details>
              <summary>
                Does my customer need an account?
              </summary>
              <p>
                No. They get a link by email, review the agreement, decide, and sign.
              </p>
            </details>
            <details>
              <summary>
                What file types can I import?
              </summary>
              <p>
                Excel, CSV, Word and PDF. AI reads the rows, maps them to your types and shows a review grid for anything it is unsure of.
              </p>
            </details>
            <details>
              <summary>
                How does billing work?
              </summary>
              <p>
                Pick a plan and pay by card at checkout. Billing is monthly or annual (annual saves 20%), and you can cancel any time.
              </p>
            </details>
            <details>
              <summary>
                Do you charge per seat?
              </summary>
              <p>
                Each plan includes some seats (Starter 2, Team 5, Business 10). Every extra seat is $19 a month.
              </p>
            </details>
            <details>
              <summary>
                Where is my data hosted?
              </summary>
              <p>
                {`${HOSTING_DATABASE} ${HOSTING_APP}`}
              </p>
            </details>
          </div>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
