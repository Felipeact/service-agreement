import { Bot, CalendarRange, ClipboardCheck, FileSpreadsheet, MailCheck, PenLine, Plug, RefreshCw, ShieldCheck, type LucideIcon } from "lucide-react";

/**
 * The Platform catalog: what the header's Platform menu lists and what `/platform` presents, in one place so the two
 * cannot drift. Shaped after buildops.com's Platform menu (capabilities, add-on modules, platform). Every line describes
 * what is built today (CONTEXT.md); add an item only when it ships.
 */

/** One entry of the Platform menu: a name, its one-line benefit, where it leads, and its icon. */
export type PlatformItem = { id: string; name: string; summary: string; href: string; icon: LucideIcon };

/** A capability of the service-agreement product, with the detail `/platform` shows for it. */
export type PlatformCapability = PlatformItem & { title: string; text: string; points: readonly string[] };

/** The service-agreement product, from the customer's list to the renewal, in the order a deal moves. */
export const PLATFORM_CAPABILITIES: readonly PlatformCapability[] = [
  {
    id: "import",
    name: "Equipment import",
    summary: "Read the customer's list with AI",
    href: "/platform#import",
    icon: FileSpreadsheet,
    title: "Start from the list the customer already sent",
    text: "Upload the Excel, CSV, Word or PDF equipment list. AI reads the rows and maps them to your own equipment types, and you settle anything it is unsure of in a review grid.",
    points: ["Excel, CSV, Word and PDF", "Mapped to your equipment types", "Doubts shown in a review grid"],
  },
  {
    id: "price",
    name: "Pricing and schedule",
    summary: "Every visit of the year, priced",
    href: "/platform#price",
    icon: CalendarRange,
    title: "A priced agreement, not a blank page",
    text: "Each service line is visits a year times the cost of a visit. Visit months sit on a 12-month grid, and the scope is written from the equipment actually on site.",
    points: ["Visits a year times cost a visit", "12-month visit grid", "Scope written from the site"],
  },
  {
    id: "review",
    name: "Customer review",
    summary: "One link, no account, your brand",
    href: "/platform#review",
    icon: MailCheck,
    title: "Your customer reviews it without an account",
    text: "They get an email with your logo and a link. On that page they read the agreement, download the PDF and accept, refuse with a reason, or ask for changes.",
    points: ["Your logo and colour", "Reminders on day 3 and day 7", "Changes open a new version"],
  },
  {
    id: "sign",
    name: "E-signature",
    summary: "Signed by both sides, audit log kept",
    href: "/platform#sign",
    icon: PenLine,
    title: "The accepted version becomes the contract",
    text: "The customer signs, then you countersign. The contract is complete only when both have signed, and the signed PDF and the audit log are kept.",
    points: ["Customer signs first", "You countersign", "Signed PDF and audit log kept"],
  },
  {
    id: "renew",
    name: "Renewals",
    summary: "Nothing quietly lapses",
    href: "/platform#renew",
    icon: RefreshCw,
    title: "Contracts renew on time, with the increase applied",
    text: "Near the end of the term, a contract under your inflation cap renews on its own with the increase applied. One over the cap becomes a renewal draft for your staff.",
    points: ["Inflation increase applied", "Your cap decides", "Drafts for the ones over it"],
  },
];

/** Field Reports: the service-report module (address /modules/technical-reports), sold as an add-on to Service Pacts or on its own. */
export const FIELD_REPORTS: PlatformCapability = {
  id: "field-reports",
  name: "Field Reports",
  summary: "Talk or type it, signed on site",
  href: "/modules/technical-reports",
  icon: ClipboardCheck,
  title: "Service reports finished before the technician leaves",
  text: "A technician types the report on a phone or talks it through with Pacts, the voice assistant, which asks one question at a time and fills in the draft. Start from a contract and the client, site, units and the month's checklist fill in. The site contact signs on the phone or confirms from an emailed link, and a sent report is locked.",
  points: ["Voice assistant, hands free", "Reads a nameplate from one photo", "Filled from the contract", "Signed on site or confirmed by link", "Locked once sent; mistakes become a correction", "Exported as JSON or CSV"],
};

/** The add-on modules column of the Platform menu. */
export const PLATFORM_MODULES: readonly PlatformItem[] = [FIELD_REPORTS];

/** The platform column: what every part of the product sits on. */
export const PLATFORM_FOUNDATION: readonly PlatformItem[] = [
  { id: "ask-ai", name: "Ask AI", summary: "Questions and set-up in the app", href: "/platform#ask-ai", icon: Bot },
  { id: "api", name: "API and AI connection", summary: "Your agreements in your own tools", href: "/developers", icon: Plug },
  { id: "security", name: "Security", summary: "How your data is kept", href: "/security", icon: ShieldCheck },
];
