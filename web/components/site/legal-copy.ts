import { HOSTING_APP, HOSTING_DATABASE, HOSTING_PROVIDERS, SITE } from "./content";
import type { LegalSection } from "./legal-page";

/** The text of the three legal pages, kept here so every design of those pages reads the same words. */
export type LegalCopy = { title: string; intro: string; updated: string; sections: readonly LegalSection[] };

export const TERMS: LegalCopy = {
  title: "Terms of service",
  intro: "These terms cover your use of Service Pacts, the software you use to build, send and track recurring service agreements.",
  updated: "2026-11-23",
  sections: [
    { heading: "Who these terms are between", body: ["They are between you, the business that creates the workspace, and Felipe Viana, who operates Service Pacts. By creating a workspace or signing in you agree to them on behalf of that business."] },
    { heading: "What the service does", body: ["Service Pacts helps you turn a customer's list of units into a priced agreement, send it to the customer, collect an electronic signature and keep the record. It does not give legal, tax or engineering advice, and it does not perform any service work."] },
    { heading: "Your agreements are yours", body: ["The wording, prices and scope of every agreement are your decision. You are responsible for checking that each agreement is accurate and is what you intend to offer before you send it. Starter wording in the product is a starting point, not legal advice."] },
    { heading: "Your account", body: ["Keep your sign-in link private and tell us if it is misused. You are responsible for what the people you invite do in your workspace."] },
    { heading: "Plans and payment", body: ["Plans are billed monthly or annually in Canadian dollars through our payment provider, Stripe. The price you see when you choose a plan is the price you are charged. You can cancel from the billing page; a cancelled workspace becomes read-only and your records stay readable."] },
    { heading: "Acceptable use", body: ["Do not use the service to send misleading agreements, to attack or overload it, or to store data you have no right to hold."] },
    { heading: "Availability", body: ["We work to keep the service running, but we do not promise it will be uninterrupted or error free."] },
    { heading: "Ending the service", body: ["You can stop using the service at any time. We may suspend a workspace that breaks these terms. Contact us to ask for your data."] },
    { heading: "Limitation of liability, governing law and electronic signatures (placeholder)", body: ["This section is a placeholder. The text on the limitation of liability, the governing law and electronic signatures has not been written yet and is waiting for a lawyer."] },
    { heading: "Changes and contact", body: ["We may update these terms and will change the date at the top when we do. Questions go through the contact page."] },
  ],
};

export const PRIVACY: LegalCopy = {
  title: "Privacy policy",
  intro: "This explains what personal information Service Pacts collects, why, and who else handles it.",
  updated: "2026-11-16",
  sections: [
    {
      heading: "What we collect",
      body: [
        "From you: your name, work email, phone and company details, and your payment details, which our payment provider holds and we never see in full.",
        "From your work in the product: customers, sites, lists of units, agreements and signatures that you or your customers enter, including your customers' names, emails and the time and network address of each signature.",
      ],
    },
    { heading: "Why we collect it", body: ["To run your workspace, send the agreements you ask us to send, record signatures, bill you, and keep the service secure. We do not sell personal information."] },
    { heading: "Who else handles it", body: ["We use service providers to run the product: a database and sign-in provider, a hosting provider, a payment provider (Stripe), an e-signature provider (DocuSeal), an email delivery provider, and an AI provider that reads the lists of units you upload when you use the import. They handle data only to provide those services."] },
    { heading: "Where it is stored", body: ["See the security page for what we can state about where data is kept."] },
    { heading: "How long we keep it", body: ["We keep your records while your workspace exists so your agreements and signed contracts stay available. Ask us to delete your workspace and we will. Signed contracts and their audit logs are records of an agreement between you and your customer."] },
    { heading: "Your choices", body: [`You can ask to see, correct or delete the personal information we hold about you by writing to ${SITE.privacyEmail}. Your customers can ask you, and you can pass the request to us.`] },
    { heading: "Changes and contact", body: [`We will change the date at the top when this policy changes. Questions and privacy requests go to ${SITE.privacyEmail}.`] },
  ],
};

export const SECURITY: LegalCopy = {
  title: "Security and data location",
  intro: "A short, plain account of how your data is protected and where it lives.",
  updated: "2026-11-23",
  sections: [
    { heading: "Your data is separated by company", body: ["Every record belongs to one company workspace, and the database refuses to show one company's records to another, even if the app itself had a bug."] },
    { heading: "Sign-in", body: ["You sign in with a one-time link sent to your email. There are no passwords to leak. Roles decide who may change records: viewers can only read."] },
    { heading: "Customers and signing", body: ["Your customer opens a private link, with no account. Signatures are collected through DocuSeal, and each signer's time and network address are kept with the signed document and its audit log."] },
    { heading: "Payments", body: ["Card details go to Stripe. We never store a card number."] },
    { heading: "Where data is kept", body: [HOSTING_DATABASE, HOSTING_APP, HOSTING_PROVIDERS] },
    { heading: "Reporting a problem", body: ["If you find a security problem, write to us through the contact page and we will respond."] },
  ],
};
