/**
 * Copy shared by the three site concepts (/concepts/site/a|b|c). Every claim here is something the product does today
 * (CONTEXT.md, Public site): no customers, logos, ratings or results. Steps and trades come from the shared site copy.
 */

/** A part of the product the module explorer (concept A) and the path cards (concept B) present. */
export type ConceptModule = {
  key: "import" | "price" | "review" | "sign" | "renew" | "reports";
  label: string;
  title: string;
  text: string;
  points: readonly string[];
};

export const MODULES: readonly ConceptModule[] = [
  {
    key: "import",
    label: "Import the list",
    title: "Start from the list the customer already sent",
    text: "Upload the Excel, CSV, Word or PDF equipment list. AI reads the rows and maps them to your own equipment types, and you settle anything it is unsure of in a review grid.",
    points: ["Excel, CSV, Word and PDF", "Mapped to your equipment types", "Doubts shown in a review grid"],
  },
  {
    key: "price",
    label: "Price the year",
    title: "A priced agreement, not a blank page",
    text: "Each service line is visits a year times the cost of a visit. Visit months sit on a 12-month grid, and the scope is written from the equipment actually on site.",
    points: ["Visits a year times cost a visit", "12-month visit grid", "Scope written from the site"],
  },
  {
    key: "review",
    label: "Send for review",
    title: "Your customer reviews it without an account",
    text: "They get an email with your logo and a link. On that page they read the agreement, download the PDF and accept, refuse with a reason, or ask for changes.",
    points: ["Your logo and colour", "Reminders on day 3 and day 7", "Changes open a new version"],
  },
  {
    key: "sign",
    label: "Sign",
    title: "The accepted version becomes the contract",
    text: "The customer signs, then you countersign. The contract is complete only when both have signed, and the signed PDF and the audit log are kept.",
    points: ["Customer signs first", "You countersign", "Signed PDF and audit log kept"],
  },
  {
    key: "renew",
    label: "Renew",
    title: "Nothing quietly lapses",
    text: "Near the end of the term, a contract under your inflation cap renews on its own with the increase applied. One over the cap becomes a renewal draft for your staff.",
    points: ["Inflation increase applied", "Your cap decides", "Drafts for the ones over it"],
  },
  {
    key: "reports",
    label: "Field reports",
    title: "Service reports finished before the tech leaves",
    text: "A technician writes the report on a phone, from the contract's checklist. The site contact signs on the phone or confirms from a link, and a sent report is locked.",
    points: ["Filled from the contract", "Signed on site or by link", "Locked once sent"],
  },
];

/** Plain facts that stand where other sites put ratings and logos. */
export const FACTS: readonly { title: string; text: string }[] = [
  { title: "No account for your customer", text: "They review, decide and sign from a link." },
  { title: "Signed PDF and audit log", text: "Kept with the contract." },
  { title: "Priced in Canadian dollars", text: "Monthly or annual billing." },
  { title: "Database hosted in Canada", text: "AWS Canada Central." },
];

/** What Service Pacts connects to, as built. The AI connection and the API depend on the plan. */
export const CONNECTIONS: readonly { name: string; text: string }[] = [
  { name: "Claude and other AI clients", text: "Ask about agreements, customers and revenue through the AI connection (MCP)." },
  { name: "Your own software", text: "Read agreements and add customers, sites and units through the API." },
  { name: "E-signature", text: "Customers sign on a page run by DocuSeal; the signed PDF comes back to you." },
  { name: "Card payments", text: "Your subscription is billed through Stripe." },
];
