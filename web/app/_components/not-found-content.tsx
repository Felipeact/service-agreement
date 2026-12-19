import Link from "next/link";
import { RedesignPage, SiteFooter } from "@/components/redesign/chrome";
import { SiteNav } from "@/components/redesign/site-nav";
import { Words } from "@/components/redesign/words";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "not-found"): same layout, classes and copy. */
export function Content() {
  return (
    <RedesignPage>
      <main>
      <div className="frame">
        <SiteNav />
        <div className="wrap hero">
          <p className="eyebrow">
            404
          </p>
          <Words as="h1" className="h-hero words" text="This page isn't on the plan." />
          <p className="lead">
            The address may be old or mistyped.
          </p>
          <div className="btns">
            <Link className="btn dark" href="/">
              Go home
            </Link>
            <Link className="btn glass" href="/pricing">
              See pricing
            </Link>
          </div>
        </div>
      </div>
      </main>
      <SiteFooter cta="Bring the next equipment list you're quoting." />
    </RedesignPage>
  );
}
