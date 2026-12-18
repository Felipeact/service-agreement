import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "product"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Product
          </p>
          <Words as="h1" className="h-page words" text="From the customer's list to a signed contract." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            Six steps, one record. Nothing is typed twice between the estimate, the contract and the field.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="steps">
            <div className="step rise" style={{ "--d": "0.00s" }}>
              <span className="n">
                STEP 1
              </span>
              <h3>
                Import
              </h3>
              <p>
                <b style={{ color: "var(--ink)", fontWeight: "600" }}>
                  {"Drop in the customer's list."}
                </b>
                {" Upload the Excel, CSV, Word or PDF the customer sent. AI reads the rows and maps them to your own item types."}
              </p>
              <div className="who">
                Estimator
              </div>
            </div>
            <div className="step rise" style={{ "--d": "0.06s" }}>
              <span className="n">
                STEP 2
              </span>
              <h3>
                Build
              </h3>
              <p>
                <b style={{ color: "var(--ink)", fontWeight: "600" }}>
                  A priced agreement, not a blank page.
                </b>
                {" Price lines are visits per year times cost per visit, on a 12-month grid."}
              </p>
              <div className="who">
                Estimator
              </div>
            </div>
            <div className="step rise" style={{ "--d": "0.12s" }}>
              <span className="n">
                STEP 3
              </span>
              <h3>
                Send
              </h3>
              <p>
                <b style={{ color: "var(--ink)", fontWeight: "600" }}>
                  An email with a review link.
                </b>
                {" Your logo, your colour and a link. Reminders on day 3 and day 7."}
              </p>
              <div className="who">
                Automatic
              </div>
            </div>
            <div className="step rise" style={{ "--d": "0.18s" }}>
              <span className="n">
                STEP 4
              </span>
              <h3>
                Decide
              </h3>
              <p>
                <b style={{ color: "var(--ink)", fontWeight: "600" }}>
                  Accept, refuse or ask for changes.
                </b>
                {" No account and no app to learn. Changes open a new version."}
              </p>
              <div className="who">
                Customer
              </div>
            </div>
            <div className="step rise" style={{ "--d": "0.24s" }}>
              <span className="n">
                STEP 5
              </span>
              <h3>
                Sign
              </h3>
              <p>
                <b style={{ color: "var(--ink)", fontWeight: "600" }}>
                  The accepted version becomes a contract.
                </b>
                {" The customer signs, then you countersign. Signed PDF and audit log kept."}
              </p>
              <div className="who">
                Customer, owner
              </div>
            </div>
            <div className="step rise" style={{ "--d": "0.30s" }}>
              <span className="n">
                STEP 6
              </span>
              <h3>
                Renew
              </h3>
              <p>
                <b style={{ color: "var(--ink)", fontWeight: "600" }}>
                  Nothing quietly lapses.
                </b>
                {" Under your inflation cap it renews on its own; over it, a draft for your staff."}
              </p>
              <div className="who">
                Automatic, staff
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="pub" style={{ paddingTop: "0" }}>
        <div className="wrap">
          <div className="bento">
            <article className="card c3 tl bl rise">
              <div className="art">
                <div className="pad">
                  <div className="mini">
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                      <b>
                        equipment-list.xlsx
                      </b>
                      <span className="pill warn">
                        1 to check
                      </span>
                    </div>
                    <div className="row-map">
                      <span className="from">
                        RTU-1 Carrier 48TC roof
                      </span>
                      <span className="muted">
                        {"→"}
                      </span>
                      <span className="to rise " style={{ "--d": "0.15s" }}>
                        Rooftop unit
                      </span>
                    </div>
                    <div className="row-map">
                      <span className="from">
                        EF-2 Greenheck exhaust
                      </span>
                      <span className="muted">
                        {"→"}
                      </span>
                      <span className="to rise " style={{ "--d": "0.30s" }}>
                        Exhaust fan
                      </span>
                    </div>
                    <div className="row-map">
                      <span className="from">
                        Blr #1 mech rm
                      </span>
                      <span className="muted">
                        {"→"}
                      </span>
                      <span className="to rise " style={{ "--d": "0.45s" }}>
                        Boiler
                      </span>
                    </div>
                    <div className="row-map">
                      <span className="from">
                        BFP 2in domestic
                      </span>
                      <span className="muted">
                        {"→"}
                      </span>
                      <span className="to rise doubt" style={{ "--d": "0.60s" }}>
                        Backflow preventer?
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Import
                </p>
                <h3>
                  The review grid
                </h3>
                <p>
                  Settle what AI was unsure of before anything is priced.
                </p>
              </div>
            </article>
            <article className="card c3 tr br rise">
              <div className="art">
                <div className="pad">
                  <div className="mini">
                    <div className="months">
                      <span />
                      <span className="muted" style={{ textAlign: "center" }}>
                        J
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        F
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        M
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        A
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        M
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        J
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        J
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        A
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        S
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        O
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        N
                      </span>
                      <span className="muted" style={{ textAlign: "center" }}>
                        D
                      </span>
                      <span>
                        Rooftop units
                      </span>
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.08s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.20s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.32s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.44s" }} />
                      <span>
                        Exhaust fans
                      </span>
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.12s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.36s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <span>
                        Boilers
                      </span>
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.36s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <span>
                        Backflow
                      </span>
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i className="on grow-y" style={{ height: "16px", "--d": "0.16s" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                      <i style={{ height: "16px" }} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Price
                </p>
                <h3>
                  The 12-month grid
                </h3>
                <p>
                  Each line lights its own visit months.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
