import Link from "next/link";
import { PlanPicker } from "@/components/redesign/plans";
import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import type { BillingInterval } from "@/domain/billing";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "home"): same layout, classes and copy. */
export function Content({ interval = "month" }: { interval?: BillingInterval }) {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <Words as="h1" className="h-hero words" text="Walk the roof once. Sell the whole year." />
          <p className="lead rise" style={{ "--d": ".35s" }}>
            {"Turn your customer's equipment list into a priced maintenance agreement, send it for review, get it signed and let it renew."}
          </p>
          <div className="btns rise" style={{ "--d": ".5s" }}>
            <Link className="btn dark" href="/register">
              Get started
            </Link>
            <Link className="btn glass" href="/demo">
              Watch the demo
            </Link>
          </div>
        </div>
      </div>
      <div className="wrap screenshot">
        <div className="shot rise" style={{ "--d": ".5s" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", borderBottom: "1px solid var(--line)" }}>
              <i style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#fca5a5", display: "block" }} />
              <i style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#fde68a", display: "block" }} />
              <i style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#86efac", display: "block" }} />
              <span className="muted" style={{ fontSize: "12px", marginLeft: "8px" }}>
                Pipeline · Blue Heron Mechanical · Sample data
              </span>
            </div>
            <div style={{ padding: "16px" }}>
              <div className="board" style={{ gridTemplateColumns: "repeat(5,minmax(180px,1fr))" }}>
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
                <div className="col">
                  <header>
                    <span className="pill ok">
                      Signed
                    </span>
                    <span>
                      $35,920
                    </span>
                  </header>
                  <div className="deal rise" style={{ "--d": "0.24s" }}>
                    <b>
                      Pine Ridge Offices
                    </b>
                    <small>
                      Pine Ridge Holdings
                    </small>
                    <span className="amt">
                      $18,800/yr
                    </span>
                    <small>
                      Signed last week
                    </small>
                  </div>
                  <div className="deal rise" style={{ "--d": "0.29s" }}>
                    <b>
                      Northgate Plaza
                    </b>
                    <small>
                      Northgate Properties
                    </small>
                    <span className="amt">
                      $17,120/yr
                    </span>
                    <small>
                      Signed in October
                    </small>
                  </div>
                </div>
                <div className="col">
                  <header>
                    <span className="pill bad">
                      Refused
                    </span>
                    <span>
                      $6,200
                    </span>
                  </header>
                  <div className="deal rise" style={{ "--d": "0.32s" }}>
                    <b>
                      Lonsdale Quay Annex
                    </b>
                    <small>
                      Harbour Inn
                    </small>
                    <span className="amt">
                      $6,200/yr
                    </span>
                    <small>
                      Refused: price
                    </small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="facts">
            <div className="rise">
              <b>
                No account for your customer
              </b>
              <span>
                They review, decide and sign from a link.
              </span>
            </div>
            <div className="rise">
              <b>
                Signed PDF and audit log
              </b>
              <span>
                Kept with the contract.
              </span>
            </div>
            <div className="rise">
              <b>
                Priced in Canadian dollars
              </b>
              <span>
                Monthly or annual billing.
              </span>
            </div>
            <div className="rise">
              <b>
                Database hosted in Canada
              </b>
              <span>
                AWS Canada Central.
              </span>
            </div>
          </div>
        </div>
      </section>
      <section className="pub" style={{ paddingTop: "0" }}>
        <div className="wrap">
          <div className="sec-head">
            <p className="eyebrow">
              Agreements
            </p>
            <Words as="h2" className="h-sec words" text="One record, from the list to the renewal." />
          </div>
          <div className="bento">
            <article className="card c4 tl rise">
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
                  Start from the list they already sent
                </h3>
                <p>
                  Excel, CSV, Word or PDF. AI maps each row to your equipment types and flags what it is unsure of.
                </p>
              </div>
            </article>
            <article className="card c2 tr rise">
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
                  A priced year, not a blank page
                </h3>
                <p>
                  Visits a year times the cost of a visit, on a 12-month grid.
                </p>
              </div>
            </article>
            <article className="card c2 bl rise">
              <div className="art">
                <div className="pad">
                  <div className="mini" style={{ display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <span className="avatar" style={{ width: "30px", height: "30px", fontSize: "11px" }}>
                        BH
                      </span>
                      <div>
                        <b>
                          Blue Heron Mechanical
                        </b>
                        <div className="muted" style={{ fontSize: "11.5px" }}>
                          Agreement for Harbour Point Tower
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: "26px", fontWeight: "500", letterSpacing: "-.03em" }}>
                      <span className="count" data-v="14280">
                        $14,280
                      </span>
                      <span className="muted" style={{ fontSize: "13px" }}>
                        /yr
                      </span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "6px" }}>
                      <span className="btn dark sm" style={{ minHeight: "32px" }}>
                        Accept
                      </span>
                      <span className="btn white sm" style={{ minHeight: "32px" }}>
                        Changes
                      </span>
                      <span className="btn white sm" style={{ minHeight: "32px" }}>
                        Refuse
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Review
                </p>
                <h3>
                  No account for your customer
                </h3>
                <p>
                  Your logo, a link, and three clear choices.
                </p>
              </div>
            </article>
            <article className="card c2 rise">
              <div className="art">
                <div className="pad">
                  <div className="mini">
                    <div className="muted" style={{ fontSize: "11px" }}>
                      Signed by the customer
                    </div>
                    <svg viewBox="0 0 220 60" className="chart" style={{ maxWidth: "240px" }}>
                      <path className="draw" d="M8 42c18-26 30-30 34-14s-8 22 4 10 20-30 30-18-6 26 8 16 22-22 32-12 4 18 18 10 30-14 50-10" fill="none" stroke="#030712" strokeWidth="2.4" strokeLinecap="round" />
                    </svg>
                    <div style={{ borderTop: "1px solid var(--line)", paddingTop: "8px", display: "flex", justifyContent: "space-between" }}>
                      <span>
                        Dana Reyes, Ridgeline Realty
                      </span>
                      <span className="pill ok">
                        Signed
                      </span>
                    </div>
                    <div style={{ marginTop: "8px", display: "flex", justifyContent: "space-between" }}>
                      <span>
                        You countersign
                      </span>
                      <span className="pill warn">
                        Waiting
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  Sign
                </p>
                <h3>
                  Accepted becomes the contract
                </h3>
                <p>
                  They sign, you countersign, the audit log is kept.
                </p>
              </div>
            </article>
            <article className="card c2 br rise">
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
                  Renew
                </p>
                <h3>
                  Nothing quietly lapses
                </h3>
                <p>
                  Under your inflation cap it renews on its own.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>
      <div className="dark-sec">
        <div className="wrap">
          <div className="sec-head">
            <p className="eyebrow light">
              Field Reports
            </p>
            <Words as="h2" className="h-sec words" text="Reports finished before the technician leaves." />
          </div>
          <div className="bento">
            <article className="card c2 tl rise">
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
                  Talk, and Pacts writes it
                </h3>
                <p>
                  The technician talks through the visit; the report fills itself in.
                </p>
              </div>
            </article>
            <article className="card c2 rise">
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
                  From the contract
                </h3>
                <p>
                  {"Each unit's checklist comes from the agreement on site."}
                </p>
              </div>
            </article>
            <article className="card c2 tr rise">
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
                  Emailed by the office
                </h3>
                <p>
                  A finished report is locked and goes out as a PDF.
                </p>
              </div>
            </article>
          </div>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="sec-head">
            <p className="eyebrow">
              Pricing
            </p>
            <Words as="h2" className="h-sec words" text="Plans priced in Canadian dollars." />
            <p>
              Every plan has every app feature. They differ in live agreements, AI imports and seats.
            </p>
          </div>
          <PlanPicker interval={interval} />
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
