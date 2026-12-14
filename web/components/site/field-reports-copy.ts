import { SITE } from "./content";

/** Only what is built today. A feature that is not built yet is not on this page. The module is named Field Reports (owner, 2026-12-14); its address stays /modules/technical-reports. */
export const FIELD_REPORTS_STEPS = [
  { title: "Write it", text: "Pick the client and the units, or start from a contract. Answer the checklist and describe the work, on a phone or at a desk, or talk it through with the voice assistant. An AI button can tidy your wording; it never adds a fact or a number, and nothing changes until you accept it." },
  { title: "Send it", text: "The site contact signs on your phone, or confirms from an emailed link that works once and expires after 14 days. Or send without a confirmation." },
  { title: "Keep it", text: "A sent report is locked. A mistake becomes a correction, a new version, and the original stays on record." },
] as const;

export const FIELD_REPORTS_WAYS = [
  { title: "Added to Service Pacts", text: "Pick a contract and the report fills in the client, the site, the units and the checklist you sold for the month. The report links back to the agreement." },
  { title: "On its own", text: "Type the client and the units. You get the same locked, confirmed report without running agreements in Service Pacts." },
] as const;

export const FIELD_REPORTS_TRUST = [
  { title: "Locked once sent", text: "A sent report cannot be edited. Each step, who did it and when, is kept in an audit trail." },
  { title: "Technicians see no prices", text: "A technician sees only their own reports and the contract details a report needs. Never prices or other people's work." },
  { title: "Yours to export", text: "Download any sent report as JSON or CSV, in a format that stays the same from version to version." },
] as const;

/** The live field assistant, as built (CONTEXT.md, Technical reports: live field assistant). */
export const FIELD_REPORTS_ASSISTANT = [
  { title: "Talk like you would to a coworker", text: "Start the assistant and describe the job. It answers out loud, asks one question at a time, and fills in the units, the checklist and the description as you go." },
  { title: "Read a nameplate", text: "Ask it to read the nameplate and it takes one photo, proposes the make, model and serial, and uses them only after you confirm. The photo is not kept." },
  { title: "Hands full", text: "Switch to a screen with one big button. Say “Stand by” to pause and “Hey Pacts” to bring it back while the app is open." },
  { title: "It never invents a number", text: "A serial, a model or a reading you did not say is dropped, not guessed. If it misheard a number, it asks you to say it again." },
  { title: "You check, then save", text: "The assistant never saves or sends. When you finish, the draft opens in the report for you to check and save." },
  { title: "20 minutes a day", text: "Each person has 20 minutes of assistant time a day. When it runs out, the report can still be written by hand." },
] as const;

export const FIELD_REPORTS_SALES_LINK = `mailto:${SITE.salesEmail}?subject=${encodeURIComponent("Field Reports")}&body=${encodeURIComponent("How many technicians do you have, and do you already use Service Pacts?\n")}`;
