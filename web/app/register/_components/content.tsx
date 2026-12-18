import Link from "next/link";
import { RedesignPage } from "@/components/redesign/chrome";
import type { ReactNode } from "react";
import { Words } from "@/components/redesign/words";
import { LogoMark } from "@/components/redesign/logo";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "register"): same layout, classes and copy. */
export function Content({ form }: { form: ReactNode }) {
  return (
    <RedesignPage>
      <main>
      <div className="frame auth" style={{ minHeight: "calc(100vh - 16px)" }}>
        <div className="side">
          <Link className="logo" href="/">
            <LogoMark />
            Service Pacts
          </Link>
          <div>
            <Words as="h1" className="h-page words" text="Start with your next list." style={{ fontSize: "clamp(40px,6vw,72px)" }} />
            <p className="lead">
              Pick a plan, tell us your trades, and your workspace is set up for them.
            </p>
          </div>
          <p style={{ margin: "0", color: "rgba(3,7,18,.6)" }}>
            Prices in CAD. Cancel any time.
          </p>
        </div>
        <div className="form-side">
          <div style={{ background: "#fff", padding: "32px", borderRadius: "24px", maxWidth: "460px", width: "100%", display: "grid", gap: "16px", boxShadow: "0 0 0 1px var(--line)" }}>
            <h2 style={{ margin: "0", fontSize: "24px", fontWeight: "500" }}>Create your account</h2>
            {form}
            <p style={{ margin: "0", fontSize: "14px" }}>
              Have an account? <Link href="/login">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
      </main>
    </RedesignPage>
  );
}
