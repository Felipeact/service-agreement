import Link from "next/link";
import { RedesignPage } from "@/components/redesign/chrome";
import type { ReactNode } from "react";
import { Words } from "@/components/redesign/words";
import { LogoMark } from "@/components/redesign/logo";

/** Built straight from the approved redesign mockup (docs/redesign-mockup, page "login"): same layout, classes and copy. */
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
            <Words as="h1" className="h-page words" text="Welcome back." style={{ fontSize: "clamp(40px,6vw,72px)" }} />
            <p className="lead">
              Sign in with the email you use at work. We send you a link and a code.
            </p>
          </div>
          <p className="muted" style={{ margin: "0", color: "rgba(3,7,18,.6)" }}>
            No password to remember.
          </p>
        </div>
        <div className="form-side">
          <div className="box in-box" style={{ background: "#fff", padding: "32px", borderRadius: "24px", maxWidth: "420px", width: "100%", display: "grid", gap: "16px" }}>
            <h2 style={{ margin: "0", fontSize: "24px", fontWeight: "500" }}>Sign in</h2>
            {form}
            <p style={{ margin: "0", fontSize: "14px" }}>
              New here? <Link href="/register">Create an account</Link>
            </p>
          </div>
        </div>
      </div>
      </main>
    </RedesignPage>
  );
}
