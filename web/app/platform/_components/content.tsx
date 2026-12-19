import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "platform"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Platform
          </p>
          <Words as="h1" className="h-page words" text="Everything a maintenance contract runs on." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            Two apps on one account: Service Pacts for agreements and Field Reports for the work on site.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="bento">
            <article className="card c3 tl rise">
              <div className="art">
                <div className="pad">
                  <div className="board" style={{ gridTemplateColumns: "repeat(3,minmax(180px,1fr))" }}>
                    <div className="col">
                      <header>
                        <span className="pill blue">
                          In progress
                        </span>
                        <span>
                          $21,400
                        </span>
                      </header>
                      <div className="deal rise" style={{ "--d": "0.00s" }}>
                        <b>
                          Harbour Point Tower
                        </b>
                        <small>
                          Northgate Properties
                        </small>
                        <span className="amt">
                          $14,280/yr
                        </span>
                        <small>
                          2 days ago
                        </small>
                      </div>
                      <div className="deal rise" style={{ "--d": "0.05s" }}>
                        <b>
                          Elm Street School
                        </b>
                        <small>
                          Westside School District
                        </small>
                        <span className="amt">
                          $7,120/yr
                        </span>
                        <small>
                          5 days ago
                        </small>
                      </div>
                    </div>
                    <div className="col">
                      <header>
                        <span className="pill violet">
                          Sent
                        </span>
                        <span>
                          $18,900
                        </span>
                      </header>
                      <div className="deal rise" style={{ "--d": "0.08s" }}>
                        <b>
                          Maple Court Plaza
                        </b>
                        <small>
                          Ridgeline Realty
                        </small>
                        <span className="amt">
                          $18,900/yr
                        </span>
                        <span className="warnline">
                          No reply in 9 days
                        </span>
                      </div>
                    </div>
                    <div className="col">
                      <header>
                        <span className="pill warn">
                          Accepted
                        </span>
                        <span>
                          $9,640
                        </span>
                      </header>
                      <div className="deal rise" style={{ "--d": "0.16s" }}>
                        <b>
                          Cedar Medical Centre
                        </b>
                        <small>
                          Cedar Health Group
                        </small>
                        <span className="amt">
                          $9,640/yr
                        </span>
                        <small>
                          Accepted today
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Service Pacts
                </p>
                <h3>
                  Agreements, from list to renewal
                </h3>
                <p>
                  Import, price, send, sign and renew on one record.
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
                  Field Reports
                </p>
                <h3>
                  {"The technician's report on a phone"}
                </h3>
                <p>
                  Hands free, talk and show, or typed. The office emails the PDF.
                </p>
              </div>
            </article>
            <article className="card c2 bl rise">
              <div className="art">
                <div className="pad">
                  <div className="mini">
                    <div className="muted" style={{ fontSize: "11px" }}>
                      Renewals, next 12 months
                    </div>
                    <svg className="chart" viewBox="0 0 560 160" role="img" aria-label="Sample line chart">
                      <defs>
                        <linearGradient id="lar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="var(--g3)" stopOpacity=".25" />
                          <stop offset="1" stopColor="var(--g3)" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="lsr" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0" stopColor="var(--g2)" />
                          <stop offset="1" stopColor="var(--g3)" />
                        </linearGradient>
                      </defs>
                      <line x1="40" x2="548" y1="136" y2="136" stroke="rgba(3,7,18,.07)" />
                      <text x="32" y="140" textAnchor="end" fontSize="10" fill="#6b7280">
                        0
                      </text>
                      <line x1="40" x2="548" y1="74" y2="74" stroke="rgba(3,7,18,.07)" />
                      <text x="32" y="78" textAnchor="end" fontSize="10" fill="#6b7280">
                        5
                      </text>
                      <line x1="40" x2="548" y1="12" y2="12" stroke="rgba(3,7,18,.07)" />
                      <text x="32" y="16" textAnchor="end" fontSize="10" fill="#6b7280">
                        10
                      </text>
                      <text x="40" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        J
                      </text>
                      <text x="86.18181818181819" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        F
                      </text>
                      <text x="132.36363636363637" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        M
                      </text>
                      <text x="178.54545454545453" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        A
                      </text>
                      <text x="224.72727272727272" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        M
                      </text>
                      <text x="270.9090909090909" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        J
                      </text>
                      <text x="317.09090909090907" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        J
                      </text>
                      <text x="363.27272727272725" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        A
                      </text>
                      <text x="409.45454545454544" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        S
                      </text>
                      <text x="455.6363636363636" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        O
                      </text>
                      <text x="501.8181818181818" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        N
                      </text>
                      <text x="548" y="154" textAnchor="middle" fontSize="10" fill="#6b7280">
                        D
                      </text>
                      <path className="fade" d="M40.0 98.8 L86.2 74.0 L132.4 111.2 L178.5 49.2 L224.7 86.4 L270.9 24.4 L317.1 61.6 L363.3 98.8 L409.5 36.8 L455.6 74.0 L501.8 86.4 L548.0 12.0 L548 136 L40 136 Z" fill="url(#lar)" />
                      <path className="draw" d="M40.0 98.8 L86.2 74.0 L132.4 111.2 L178.5 49.2 L224.7 86.4 L270.9 24.4 L317.1 61.6 L363.3 98.8 L409.5 36.8 L455.6 74.0 L501.8 86.4 L548.0 12.0" fill="none" stroke="url(#lsr)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                      <circle className="pop" style={{ "--d": "0.60s" }} cx="178.54545454545453" cy="49.2" r="4" fill="#fff" stroke="var(--g3)" strokeWidth="2" />
                      <circle className="pop" style={{ "--d": "0.80s" }} cx="270.9090909090909" cy="24.39999999999999" r="4" fill="#fff" stroke="var(--g3)" strokeWidth="2" />
                      <circle className="pop" style={{ "--d": "1.10s" }} cx="409.45454545454544" cy="36.8" r="4" fill="#fff" stroke="var(--g3)" strokeWidth="2" />
                      <circle className="pop" style={{ "--d": "1.40s" }} cx="548" cy="12" r="4" fill="#fff" stroke="var(--g3)" strokeWidth="2" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Reports
                </p>
                <h3>
                  See where the money is
                </h3>
                <p>
                  Pipeline value, win rate and renewals at a glance.
                </p>
              </div>
            </article>
            <article className="card c2 rise">
              <div className="art">
                <div className="pad">
                  <div className="code" style={{ fontSize: "11.5px", padding: "14px" }}>
                    {"GET /api/v1/agreements?stage=sent\n{\n  \"data\": [{ \"number\": \"SA-0139\",\n    \"site\": \"Maple Court Plaza\",\n    \"annual\": 18900 }]\n}"}
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  API and AI
                </p>
                <h3>
                  Connect your own tools
                </h3>
                <p>
                  A REST API and an MCP server for AI assistants.
                </p>
              </div>
            </article>
            <article className="card c2 br rise">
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
                  Imports
                </p>
                <h3>
                  Your lists, read for you
                </h3>
                <p>
                  Rows mapped to your types, doubts in a review grid.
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
