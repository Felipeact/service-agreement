import { DemoPlayer } from "@/components/redesign/demo-player";
import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "demo"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Demo
          </p>
          <Words as="h1" className="h-page words" text="See a deal move from the list to the signature." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            A 72-second walkthrough of a real workspace with sample data.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="shot rise">
            <DemoPlayer />
          </div>
          <div className="steps" style={{ marginTop: "48px" }}>
            <div className="step">
              <span className="n">
                0:00
              </span>
              <h3>
                Import
              </h3>
              <p>
                {"Drop in the customer's list."}
              </p>
            </div>
            <div className="step">
              <span className="n">
                0:24
              </span>
              <h3>
                Build
              </h3>
              <p>
                A priced agreement, not a blank page.
              </p>
            </div>
            <div className="step">
              <span className="n">
                0:48
              </span>
              <h3>
                Send
              </h3>
              <p>
                An email with a review link.
              </p>
            </div>
          </div>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
