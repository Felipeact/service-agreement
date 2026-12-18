import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "field-reports"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Field Reports
          </p>
          <Words as="h1" className="h-page words" text="Service reports finished before the technician leaves." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            Hands free, talk and show, or typed. Filled from the contract, emailed by the office as a PDF.
          </p>
        </div>
      </div>
      <div className="dark-sec">
        <div className="wrap">
          <div className="bento">
            <article className="card c3 tl rise">
              <div className="art">
                <div className="pad" style={{ display: "grid", placeItems: "center", height: "100%" }}>
                  <div style={{ display: "flex", gap: "4px", alignItems: "center", height: "120px" }}>
                    <i className="wave" style={{ "--d": "0.00s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "20px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.06s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "72px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.12s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "99px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.18s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "89px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.24s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "47px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.30s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "48px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.36s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "90px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.42s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "99px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.48s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "71px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.54s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "21px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.60s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "73px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.66s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "99px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.72s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "88px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.78s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "46px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.84s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "49px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.90s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "90px", display: "block" }} />
                    <i className="wave" style={{ "--d": "0.96s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "98px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.02s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "69px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.08s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "23px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.14s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "74px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.20s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "99px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.26s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "88px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.32s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "44px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.38s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "51px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.44s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "91px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.50s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "98px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.56s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "68px", display: "block" }} />
                    <i className="wave" style={{ "--d": "1.62s", width: "5px", borderRadius: "3px", background: "linear-gradient(var(--g2),var(--g3))", height: "24px", display: "block" }} />
                  </div>
                  <div style={{ color: "#d1d5db", fontSize: "13px", marginTop: "8px" }}>
                    {"\"RTU-2 done. Filters changed, belts are worn.\""}
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Hands free
                </p>
                <h3>
                  Pacts listens and writes
                </h3>
                <p>
                  Talk through the visit with your hands on the unit.
                </p>
              </div>
            </article>
            <article className="card c3 tr rise">
              <div className="art">
                <div className="pad" style={{ display: "flex", justifyContent: "center" }}>
                  <div className="mini" style={{ width: "210px", borderRadius: "24px", border: "5px solid #030712", padding: "14px" }}>
                    <b>
                      RTU-2, spring visit
                    </b>
                    <div className="muted" style={{ fontSize: "11px", marginBottom: "8px" }}>
                      Harbour Point Tower
                    </div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", padding: "3px 0" }}>
                      <svg viewBox="0 0 20 20" width="14" height="14">
                        <path className="draw" style={{ "--d": "0.20s" }} d="m4 10 4 4 8-9" fill="none" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                      Filters replaced
                    </div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", padding: "3px 0" }}>
                      <svg viewBox="0 0 20 20" width="14" height="14">
                        <path className="draw" style={{ "--d": "0.40s" }} d="m4 10 4 4 8-9" fill="none" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                      Belts checked
                    </div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", padding: "3px 0" }}>
                      <svg viewBox="0 0 20 20" width="14" height="14">
                        <path className="draw" style={{ "--d": "0.60s" }} d="m4 10 4 4 8-9" fill="none" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                      Pressures logged
                    </div>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", padding: "3px 0" }}>
                      <svg viewBox="0 0 20 20" width="14" height="14">
                        <path className="draw" style={{ "--d": "0.80s" }} d="m4 10 4 4 8-9" fill="none" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                      Drain cleared
                    </div>
                    <div className="btn dark sm" style={{ width: "100%", marginTop: "10px", minHeight: "32px" }}>
                      Finish report
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Checklist
                </p>
                <h3>
                  Filled from the contract
                </h3>
                <p>
                  Every unit on site, with its own checklist.
                </p>
              </div>
            </article>
            <article className="card c2 bl rise">
              <div className="art">
                <div className="pad">
                  <div className="mini" style={{ maxWidth: "240px", margin: "0 auto" }}>
                    <b>
                      Job Report TR-0217
                    </b>
                    <div className="muted" style={{ fontSize: "11px" }}>
                      Elm Street School · Dec 18
                    </div>
                    <div style={{ height: "6px", borderRadius: "3px", background: "var(--soft2)", margin: "10px 0 6px" }} />
                    <div style={{ height: "6px", width: "80%", borderRadius: "3px", background: "var(--soft2)", marginBottom: "6px" }} />
                    <div style={{ height: "6px", width: "60%", borderRadius: "3px", background: "var(--soft2)" }} />
                    <div style={{ display: "flex", gap: "6px", marginTop: "12px" }}>
                      <span className="pill ok">
                        Finished
                      </span>
                      <span className="pill blue">
                        Emailed
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  PDF
                </p>
                <h3>
                  Job Report, emailed
                </h3>
                <p>
                  The office sends it to the client with one tap.
                </p>
              </div>
            </article>
            <article className="card c2 rise">
              <div className="art">
                <div className="pad">
                  <div className="mini" style={{ color: "#e5e7eb" }}>
                    3 answers on this phone
                    <br />
                    <span className="pill warn" style={{ marginTop: "8px" }}>
                      Waiting for signal
                    </span>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Offline
                </p>
                <h3>
                  Works without signal
                </h3>
                <p>
                  Answers wait on the phone and go when it reconnects.
                </p>
              </div>
            </article>
            <article className="card c2 br rise">
              <div className="art">
                <div className="pad">
                  <div className="code" style={{ fontSize: "11.5px", padding: "14px" }}>
                    {"GET /api/v1/agreements?stage=sent\n{\n  \"data\": [{ \"number\": \"SA-0139\",\n    \"site\": \"Maple Court Plaza\",\n    \"annual\": 18900 }]\n}"}
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Webhook
                </p>
                <h3>
                  Tell your other systems
                </h3>
                <p>
                  A signed message when a report is finished or emailed.
                </p>
              </div>
            </article>
          </div>
        </div>
      </div>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
