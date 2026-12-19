import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "developers"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            API and AI
          </p>
          <Words as="h1" className="h-page words" text="Connect Service Pacts to your own tools." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            A REST API with your own keys, and an MCP server so AI assistants can read and act on your agreements.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap">
          <div className="bento">
            <article className="card c3 tl bl rise">
              <div className="art">
                <div className="pad">
                  <div className="code" style={{ fontSize: "11.5px", padding: "14px" }}>
                    {"GET /api/v1/agreements?stage=sent\n{\n  \"data\": [{ \"number\": \"SA-0139\",\n    \"site\": \"Maple Court Plaza\",\n    \"annual\": 18900 }]\n}"}
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  REST API
                </p>
                <h3>
                  Read and write agreements
                </h3>
                <p>
                  Bearer keys per member, scoped to your company.
                </p>
              </div>
            </article>
            <article className="card c3 tr br rise">
              <div className="art">
                <div className="pad">
                  <div className="code" style={{ fontSize: "11.5px", padding: "14px" }}>
                    {"{ \"mcpServers\": {\n  \"service-pacts\": {\n    \"url\": \"https://servicepacts.com/api/mcp\"\n} } }"}
                  </div>
                </div>
              </div>
              <div className="txt">
                <p className="eyebrow">
                  MCP
                </p>
                <h3>
                  For AI assistants
                </h3>
                <p>
                  Search, read and draft, with write tools only when you allow them.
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
