import { SITE } from "./content";

/** Copy of the About, Contact and FAQ pages, shared by every design of those pages. */

export const ABOUT_PRINCIPLES = [
  ["You always know where a deal stands.", "Every agreement and contract has one clear state, how long it has been there, and what happens next."],
  ["Your customer's list can arrive messy.", "Send it as it came. Doubtful rows are flagged for you to review, and nobody retypes a spreadsheet."],
  ["Your customer sees your name.", "Anything your customer sees looks like it came from you, not from us."],
  ["One job, done thoroughly.", "From list to signature, in depth. Project contracts and field dispatch are out."],
  ["Everything leaves a record.", "Approvals, signatures and automated actions leave evidence you can show."],
] as const;

/** The three public mailboxes and what each is for. */
export const CONTACT_MAILBOXES = [
  { address: SITE.salesEmail, purpose: "Pricing, plans and whether it fits your business." },
  { address: SITE.supportEmail, purpose: "Help for members: sign-in, imports, agreements, billing." },
  { address: SITE.contactEmail, purpose: "Anything else, including legal and press." },
] as const;

/** The questions in three groups, so a buyer finds theirs without reading twelve. A question not listed here is shown last. */
export const FAQ_GROUPS: { title: string; questions: string[] }[] = [
  {
    title: "How it works",
    questions: ["Who is it for?", "Is it a field-service suite?", "What file types can I import?", "Can I use more than one trade?", "What does it not do?"],
  },
  {
    title: "Customers and signing",
    questions: ["Does my customer need an account?", "Will my customer see your brand?", "Are e-signatures legally valid?", "What about Quebec?"],
  },
  {
    title: "Plans and billing",
    questions: ["How does billing work?", "What is a live agreement?", "Do you charge per seat?"],
  },
];
