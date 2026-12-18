import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "contact"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow rise">
            Contact
          </p>
          <Words as="h1" className="h-page words" text="A person answers." />
          <p className="lead rise" style={{ "--d": ".3s" }}>
            Questions before you buy, help with your account, or anything else.
          </p>
        </div>
      </div>
      <section className="pub">
        <div className="wrap two">
          <div style={{ display: "grid", gap: "20px" }}>
            <div>
              <p className="eyebrow">
                General
              </p>
              <a href="mailto:hello@servicepacts.com" style={{ fontSize: "20px", fontWeight: "500" }}>
                hello@servicepacts.com
              </a>
            </div>
            <div>
              <p className="eyebrow">
                Support
              </p>
              <a href="mailto:support@servicepacts.com" style={{ fontSize: "20px", fontWeight: "500" }}>
                support@servicepacts.com
              </a>
            </div>
            <div>
              <p className="eyebrow">
                Sales
              </p>
              <a href="mailto:sales@servicepacts.com" style={{ fontSize: "20px", fontWeight: "500" }}>
                sales@servicepacts.com
              </a>
            </div>
          </div>
          <form className="box in-box fgrid" action="mailto:hello@servicepacts.com" method="post" encType="text/plain">
            <label className="f">
              Name
              <input className="in" id="c-name" name="name" autoComplete="name" required />
            </label>
            <label className="f">
              Email
              <input className="in" id="c-email" name="email" type="email" autoComplete="email" required />
            </label>
            <label className="f full">
              Message
              <textarea className="in" id="c-msg" name="message" required />
            </label>
            <div className="full">
              <button className="btn dark" type="submit">
                Send message
              </button>
            </div>
          </form>
        </div>
      </section>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
