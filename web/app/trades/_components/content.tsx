import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "trades"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Trades
          </p>
          <Words as="h1" className="h-page words" text="Set up for the work you already do." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            Starter packs of equipment types, checklists and visit months. Edit any of it.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="trades">
            <div className="trade rise" style={{ "--d": "0.00s" }}>
              <span className="pill ok" style={{ alignSelf: "flex-start" }}>
                Starter pack ready
              </span>
              <h3>
                Heating and cooling
              </h3>
              <p style={{ margin: "0", color: "var(--ink2)" }}>
                The fullest pack, with a maintenance checklist for each type and default visit months for spring and fall.
              </p>
              <div className="chips">
                <span className="chip">
                  Rooftop units
                </span>
                <span className="chip">
                  Air handlers
                </span>
                <span className="chip">
                  Boilers
                </span>
                <span className="chip">
                  Make-up air
                </span>
                <span className="chip">
                  Split systems
                </span>
                <span className="chip">
                  Chillers
                </span>
              </div>
              <span className="muted" style={{ fontSize: "13px", marginTop: "auto" }}>
                About 40 types
              </span>
            </div>
            <div className="trade rise" style={{ "--d": "0.08s" }}>
              <span className="pill ok" style={{ alignSelf: "flex-start" }}>
                Starter pack ready
              </span>
              <h3>
                Plumbing
              </h3>
              <p style={{ margin: "0", color: "var(--ink2)" }}>
                Backflow, water heaters, pumps and more.
              </p>
              <div className="chips">
                <span className="chip">
                  Backflow preventers
                </span>
                <span className="chip">
                  Water heaters
                </span>
                <span className="chip">
                  Sump pumps
                </span>
                <span className="chip">
                  Grease interceptors
                </span>
              </div>
              <span className="muted" style={{ fontSize: "13px", marginTop: "auto" }}>
                20 types
              </span>
            </div>
            <div className="trade rise" style={{ "--d": "0.16s" }}>
              <span className="pill ok" style={{ alignSelf: "flex-start" }}>
                Starter pack ready
              </span>
              <h3>
                Electrical
              </h3>
              <p style={{ margin: "0", color: "var(--ink2)" }}>
                Panels, emergency lighting and generators, with checklists you can edit.
              </p>
              <div className="chips">
                <span className="chip">
                  Panels
                </span>
                <span className="chip">
                  Emergency lighting
                </span>
                <span className="chip">
                  Generators
                </span>
                <span className="chip">
                  Transfer switches
                </span>
              </div>
              <span className="muted" style={{ fontSize: "13px", marginTop: "auto" }}>
                20 types
              </span>
            </div>
            <div className="trade rise" style={{ "--d": "0.24s" }}>
              <span className="pill violet" style={{ alignSelf: "flex-start" }}>
                Drafted with you
              </span>
              <h3>
                Another trade
              </h3>
              <p style={{ margin: "0", color: "var(--ink2)" }}>
                Describe your trade or upload a proposal you already use. AI drafts the types, checklists and visit months, and you review every line.
              </p>
              <div className="chips">
                <span className="chip">
                  Janitorial areas
                </span>
                <span className="chip">
                  Landscaping zones
                </span>
                <span className="chip">
                  Pest control stations
                </span>
                <span className="chip">
                  Pools
                </span>
              </div>
              <span className="muted" style={{ fontSize: "13px", marginTop: "auto" }}>
                Your list
              </span>
            </div>
          </div>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
