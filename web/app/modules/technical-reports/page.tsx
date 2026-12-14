import type { Metadata } from "next";
import { SITE } from "@/components/site/content";
import { AssistantMock } from "@/components/site/mock-ui";
import { PageHero, SectionHead, Wrap } from "@/components/site/sections";
import { SiteShell } from "@/components/site/site-shell";
import { LinkButton } from "@/components/ui/link-button";

export const metadata: Metadata = {
  title: "Field Reports",
  description: "Service reports a technician writes or talks through on a phone, signed on site or confirmed from a link, and exported as data. An add-on to Service Pacts or on its own.",
};

/** Only what is built today. A feature that is not built yet is not on this page. The module is named Field Reports (owner, 2026-12-14); its address stays /modules/technical-reports. */
const STEPS = [
  { title: "Write it", text: "Pick the client and the units, or start from a contract. Answer the checklist and describe the work, on a phone or at a desk, or talk it through with the voice assistant. An AI button can tidy your wording; it never adds a fact or a number, and nothing changes until you accept it." },
  { title: "Send it", text: "The site contact signs on your phone, or confirms from an emailed link that works once and expires after 14 days. Or send without a confirmation." },
  { title: "Keep it", text: "A sent report is locked. A mistake becomes a correction, a new version, and the original stays on record." },
] as const;

const WAYS = [
  { title: "Added to Service Pacts", text: "Pick a contract and the report fills in the client, the site, the units and the checklist you sold for the month. The report links back to the agreement." },
  { title: "On its own", text: "Type the client and the units. You get the same locked, confirmed report without running agreements in Service Pacts." },
] as const;

const TRUST = [
  { title: "Locked once sent", text: "A sent report cannot be edited. Each step, who did it and when, is kept in an audit trail." },
  { title: "Technicians see no prices", text: "A technician sees only their own reports and the contract details a report needs. Never prices or other people's work." },
  { title: "Yours to export", text: "Download any sent report as JSON or CSV, in a format that stays the same from version to version." },
] as const;

/** The live field assistant, as built (CONTEXT.md, Technical reports: live field assistant). */
const ASSISTANT = [
  { title: "Talk like you would to a coworker", text: "Start the assistant and describe the job. It answers out loud, asks one question at a time, and fills in the units, the checklist and the description as you go." },
  { title: "Read a nameplate", text: "Ask it to read the nameplate and it takes one photo, proposes the make, model and serial, and uses them only after you confirm. The photo is not kept." },
  { title: "Hands full", text: "Switch to a screen with one big button. Say “Stand by” to pause and “Hey Pacts” to bring it back while the app is open." },
  { title: "It never invents a number", text: "A serial, a model or a reading you did not say is dropped, not guessed. If it misheard a number, it asks you to say it again." },
  { title: "You check, then save", text: "The assistant never saves or sends. When you finish, the draft opens in the report for you to check and save." },
  { title: "20 minutes a day", text: "Each person has 20 minutes of assistant time a day. When it runs out, the report can still be written by hand." },
] as const;

const SALES_LINK = `mailto:${SITE.salesEmail}?subject=${encodeURIComponent("Field Reports")}&body=${encodeURIComponent("How many technicians do you have, and do you already use Service Pacts?\n")}`;

export default function FieldReportsPage() {
  return (
    <SiteShell>
      <PageHero title="Service reports your technicians finish before they leave the site." accent="before they leave the site." text="Field Reports is a module for Service Pacts. Technicians type the report or talk it through with a voice assistant. Add it to your agreements, or use it on its own.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <LinkButton href={SALES_LINK} variant="primary">Contact sales</LinkButton>
          <LinkButton href="#how-it-works">See how it works</LinkButton>
        </div>
      </PageHero>

      <section id="how-it-works" className="scroll-mt-20 bg-surface">
        <Wrap className="flex flex-col gap-8 py-14 lg:py-20">
          <SectionHead title="From the job to the client's inbox" />
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-2 rounded-panel border border-hairline bg-ground p-5">
                <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full bg-action-tint font-display text-[14px] font-bold text-action-press">{index + 1}</span>
                <h3 className="font-display text-[18px] font-semibold tracking-tight">{step.title}</h3>
                <p className="text-ink-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </Wrap>
      </section>

      <section id="voice-assistant" className="scroll-mt-20 border-t border-hairline bg-ground">
        <Wrap className="grid items-center gap-10 py-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:py-20">
          <div className="flex flex-col gap-8">
            <SectionHead title="Talk it through, hands free" text="Pacts, the voice assistant, listens while you work and writes the draft for you. It runs in the phone's browser, with nothing to install." />
            <ul className="grid gap-4 sm:grid-cols-2">
              {ASSISTANT.map((item) => (
                <li key={item.title} className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-surface p-5">
                  <h3 className="font-display text-[17px] font-semibold tracking-tight">{item.title}</h3>
                  <p className="text-ink-2">{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
          <AssistantMock />
        </Wrap>
      </section>

      <section className="border-t border-hairline bg-surface">
        <Wrap className="flex flex-col gap-8 py-14 lg:py-20">
          <SectionHead title="Use it with Service Pacts, or by itself" text="A report never needs a contract behind it. When there is one, it saves typing." />
          <div className="grid gap-4 md:grid-cols-2">
            {WAYS.map((way) => (
              <div key={way.title} className="flex flex-col gap-2 rounded-panel border border-hairline bg-ground p-6">
                <h3 className="font-display text-[18px] font-semibold tracking-tight">{way.title}</h3>
                <p className="text-ink-2">{way.text}</p>
              </div>
            ))}
          </div>
        </Wrap>
      </section>

      <section className="border-t border-hairline bg-ground">
        <Wrap className="flex flex-col gap-8 py-14 lg:py-20">
          <SectionHead title="Reports you can stand behind" />
          <div className="grid gap-4 md:grid-cols-3">
            {TRUST.map((item) => (
              <div key={item.title} className="flex flex-col gap-2 rounded-panel border border-hairline bg-surface p-5">
                <h3 className="font-display text-[17px] font-semibold tracking-tight">{item.title}</h3>
                <p className="text-ink-2">{item.text}</p>
              </div>
            ))}
          </div>
        </Wrap>
      </section>

      <section id="contact" className="scroll-mt-20 border-t border-hairline bg-surface">
        <Wrap className="flex flex-col gap-4 py-14 lg:py-20">
          <SectionHead title="Talk to us about Field Reports" text="Field Reports is set up by our team and priced for your number of technicians. Tell us how many you have and whether you already use Service Pacts." />
          <div className="flex flex-col gap-2 sm:flex-row">
            <LinkButton href={SALES_LINK} variant="primary">Contact sales</LinkButton>
          </div>
          <p className="text-[13px] text-ink-2">This opens an email to {SITE.salesEmail}. We use what you write only to reply.</p>
        </Wrap>
      </section>
    </SiteShell>
  );
}
