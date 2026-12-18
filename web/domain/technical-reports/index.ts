/**
 * Technical reports: the rules a service report follows, with no I/O (spec: .specs/features/technical-reports/plan.md).
 *
 * A report stands alone. It stores its own snapshot of client, site, units, checklist and work date; links to a customer, an
 * agreement or an asset are optional shortcuts, never requirements. It is not tied to a visit (decision 23).
 */

/** The module key an org needs before it can reach reports. Sold by contact sales, not a plan tier. */
export const TECHNICAL_REPORTS_MODULE = "technical_reports";
export type ModuleKey = typeof TECHNICAL_REPORTS_MODULE;

/** Whether the org's enabled modules include this one. An unknown or missing list means no. */
export function hasModule(enabled: readonly string[] | null | undefined, key: ModuleKey): boolean {
  return !!enabled && enabled.includes(key);
}

export const REPORT_KINDS = ["preventive_maintenance", "diagnostic", "other"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const KIND_LABELS: Record<ReportKind, string> = {
  preventive_maintenance: "Preventive maintenance",
  diagnostic: "Diagnostic or repair",
  other: "Other",
};

/** `draft` is the only editable state. `sent` is a report sent without sign-off. */
export const REPORT_STATUSES = ["draft", "sent", "awaiting_confirmation", "signed_on_site", "confirmed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const STATUS_LABELS: Record<ReportStatus, string> = {
  draft: "Draft",
  sent: "Finished",
  // Reports are no longer signed (2026-12-17). Older reports kept these statuses in the database and now read as finished.
  awaiting_confirmation: "Finished",
  signed_on_site: "Finished",
  confirmed: "Finished",
};

/** The two states the app, the API and the tools name (SP-20, SP-27): a report is a draft or finished. */
export const REPORT_STAGES = ["draft", "finished"] as const;
export type ReportStage = (typeof REPORT_STAGES)[number];

/** A draft stays a draft; every other stored status (sent, and the older signing ones) is finished. */
export const reportStage = (status: ReportStatus): ReportStage => (status === "draft" ? "draft" : "finished");

/** How the client signs off when the report is sent. */
export const SIGNOFF_MODES = ["on_site", "link", "none"] as const;
export type SignoffMode = (typeof SIGNOFF_MODES)[number];

export const CHECKLIST_RESULTS = ["done", "not_done", "needs_work", "na"] as const;
export type ChecklistResult = (typeof CHECKLIST_RESULTS)[number];

/** Sizes the database and the forms both hold to; one place so they cannot drift. */
export const LIMITS = {
  description: 10_000,
  summary: 2_000,
  note: 500,
  name: 200,
  recommended: 25,
  units: 50,
  itemsPerUnit: 100,
  photosPerUnit: 20,
  photoBytes: 10 * 1024 * 1024,
} as const;

/** How long a client confirmation link works. The database sets the real expiry from this. */
export const CONFIRM_LINK_DAYS = 14;

/** The version of the exported JSON. Bump it only for a breaking change; other systems read this. */
export const EXPORT_SCHEMA_VERSION = 1;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"] as const;

// ---------------------------------------------------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------------------------------------------------

/** Who may edit at each stage: only a draft. Anything sent or signed is a record; a correction is a new version. */
export function isEditable(status: ReportStatus): boolean {
  return status === "draft";
}

const TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  draft: ["sent", "awaiting_confirmation", "signed_on_site"],
  sent: [],
  awaiting_confirmation: ["confirmed"],
  signed_on_site: [],
  confirmed: [],
};

export function canTransition(from: ReportStatus, to: ReportStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** The status a draft takes when it is sent with this sign-off mode. */
export function statusAfterSend(mode: SignoffMode): ReportStatus {
  return mode === "on_site" ? "signed_on_site" : mode === "link" ? "awaiting_confirmation" : "sent";
}

// ---------------------------------------------------------------------------------------------------------------------
// Report data
// ---------------------------------------------------------------------------------------------------------------------

export type ChecklistItem = { description: string; result: ChecklistResult | null; note: string | null };

export type ReportUnit = {
  /** The stored unit's id; absent for a unit not saved yet. Carried through saves so a unit keeps its photos. */
  id?: string | null;
  /** The unit tag the client reads, e.g. "RTU-3". */
  tag: string | null;
  /** Equipment type name, e.g. "Rooftop unit". */
  type: string;
  model: string | null;
  serial: string | null;
  /** The linked asset, when picked from a contract; null for a unit typed in. */
  assetId: string | null;
  items: ChecklistItem[];
  /** Photo captions in order; the files live in private storage. */
  photoCaptions: string[];
};

export type ReportDraft = {
  kind: ReportKind;
  /** `YYYY-MM-DD`. The day the work was done; not a visit record. */
  workDate: string;
  clientName: string;
  siteAddress: string | null;
  clientEmail: string | null;
  summary: string;
  description: string;
  recommendedWork: string[];
  units: ReportUnit[];
};

const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Control characters, line and paragraph separators and bidirectional overrides (they can disguise text in a PDF or an email). Written as escapes so the source stays plain ASCII. */
const UNSAFE_CHARACTERS = new RegExp("[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]", "g");

/** Text safe to store and to print in a PDF or an email: normalised, control characters removed, trimmed, capped. */
export function cleanText(value: string | null | undefined, max: number): string {
  if (!value) return "";
  const stripped = value.normalize("NFC").replace(/\r\n?/g, "\n").replace(UNSAFE_CHARACTERS, "");
  return stripped.replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
}

function cleanOptional(value: string | null | undefined, max: number): string | null {
  const text = cleanText(value, max);
  return text === "" ? null : text;
}

function validDate(value: string): boolean {
  if (!DATE_SHAPE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 2000 || year > 2099 || month < 1 || month > 12) return false;
  const daysInMonth = [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day >= 1 && day <= daysInMonth;
}

export type DraftResult = { ok: true; value: ReportDraft } | { ok: false; errors: Record<string, string> };

/**
 * Checks and cleans a draft the technician is saving. A draft may be unfinished (no units yet), so only what would corrupt
 * the record is refused here; `readyToSend` holds the stricter bar.
 */
export function validateReportDraft(input: Partial<ReportDraft> & { kind?: string }): DraftResult {
  const errors: Record<string, string> = {};
  const kind = input.kind;
  if (!kind || !(REPORT_KINDS as readonly string[]).includes(kind)) errors.kind = "Choose the type of report.";
  const workDate = (input.workDate ?? "").trim();
  if (!validDate(workDate)) errors.workDate = "Enter the work date as a real date.";
  const clientName = cleanText(input.clientName, LIMITS.name);
  if (clientName === "") errors.clientName = "Enter the client's name.";
  const clientEmail = cleanOptional(input.clientEmail, 254);
  if (clientEmail && !EMAIL_SHAPE.test(clientEmail)) errors.clientEmail = "Enter a valid email address or leave it empty.";

  const unitsIn = input.units ?? [];
  if (unitsIn.length > LIMITS.units) errors.units = `A report holds up to ${LIMITS.units} units.`;
  const units: ReportUnit[] = unitsIn.slice(0, LIMITS.units).map((unit, index) => {
    const type = cleanText(unit.type, LIMITS.name);
    if (type === "") errors[`units.${index}.type`] = "Enter the equipment type.";
    if (unit.items.length > LIMITS.itemsPerUnit) errors[`units.${index}.items`] = `A unit holds up to ${LIMITS.itemsPerUnit} checklist items.`;
    if (unit.photoCaptions.length > LIMITS.photosPerUnit) errors[`units.${index}.photos`] = `A unit holds up to ${LIMITS.photosPerUnit} photos.`;
    return {
      id: unit.id ?? null,
      tag: cleanOptional(unit.tag, 60),
      type,
      model: cleanOptional(unit.model, 120),
      serial: cleanOptional(unit.serial, 120),
      assetId: unit.assetId,
      items: unit.items.slice(0, LIMITS.itemsPerUnit).map((item) => {
        if (item.result !== null && !(CHECKLIST_RESULTS as readonly string[]).includes(item.result)) errors[`units.${index}.items`] = "A checklist result is not recognised.";
        return { description: cleanText(item.description, LIMITS.name), result: item.result, note: cleanOptional(item.note, LIMITS.note) };
      }),
      photoCaptions: unit.photoCaptions.slice(0, LIMITS.photosPerUnit).map((caption) => cleanText(caption, LIMITS.name)),
    };
  });

  if ((input.recommendedWork ?? []).length > LIMITS.recommended) errors.recommendedWork = `Up to ${LIMITS.recommended} recommended items.`;
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      kind: kind as ReportKind,
      workDate,
      clientName,
      siteAddress: cleanOptional(input.siteAddress, 300),
      clientEmail,
      summary: cleanText(input.summary, LIMITS.summary),
      description: cleanText(input.description, LIMITS.description),
      recommendedWork: (input.recommendedWork ?? []).map((line) => cleanText(line, LIMITS.name)).filter((line) => line !== ""),
      units,
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Checklist from the sold scope
// ---------------------------------------------------------------------------------------------------------------------

/** One task of an equipment type's maintenance checklist. `visitMonths` null means every visit; else only those months (1 to 12). */
export type ScopeTask = { description: string; visitMonths: readonly number[] | null };

/** The checklist items for a unit worked on in `workMonth` (1 to 12): tasks for every visit, plus seasonal ones due this month. */
export function checklistFromScope(tasks: readonly ScopeTask[], workMonth: number): ChecklistItem[] {
  return tasks
    .filter((task) => task.visitMonths === null || task.visitMonths.includes(workMonth))
    .map((task) => ({ description: cleanText(task.description, LIMITS.name), result: null, note: null }));
}

/** The numbers in a text as written (`1,200` and `1200` are different spellings, so both compare as typed). */
export function numbersIn(text: string): string[] {
  return text.match(/\d+(?:[.,]\d+)*/g) ?? [];
}

/**
 * Whether a tidied description keeps to what the technician wrote: every number they typed is still there, and none was added. The
 * AI may reword, but it must never invent a reading, a count or a size. A proposal that fails this is thrown away.
 */
export function tidyIsFaithful(original: string, tidied: string): boolean {
  const before = [...numbersIn(original)].sort();
  const after = [...numbersIn(tidied)].sort();
  return before.length === after.length && before.every((value, index) => value === after[index]);
}

/** What the price-free prefill function returns for a contract. */
export type ContractPrefill = {
  agreementId: string;
  agreementNumber: string | null;
  customerId: string;
  customerName: string;
  siteId: string;
  siteName: string | null;
  siteAddress: string | null;
  clientEmail: string | null;
  units: { assetId: string; tag: string | null; type: string; model: string | null; tasks: ScopeTask[] }[];
};

/** The report fields a contract fills in: client, site, email, and each unit with the checklist due in the month of the work. */
export type PrefilledDraft = {
  customerId: string;
  siteId: string;
  agreementId: string;
  clientName: string;
  siteAddress: string | null;
  clientEmail: string | null;
  units: ReportUnit[];
};

/**
 * Turns a contract's prefill into the start of a report. Every checklist item starts unanswered: nothing is ticked for the
 * technician. `workMonth` is 1 to 12, the month of the work date.
 */
export function draftFromPrefill(prefill: ContractPrefill, workMonth: number): PrefilledDraft {
  return {
    customerId: prefill.customerId,
    siteId: prefill.siteId,
    agreementId: prefill.agreementId,
    clientName: cleanText(prefill.customerName, LIMITS.name),
    siteAddress: cleanOptional(prefill.siteAddress ?? prefill.siteName, 300),
    clientEmail: cleanOptional(prefill.clientEmail, 254),
    units: prefill.units.slice(0, LIMITS.units).map((unit) => ({
      id: null,
      tag: cleanOptional(unit.tag, 60),
      type: cleanText(unit.type, LIMITS.name),
      model: cleanOptional(unit.model, 120),
      serial: null,
      assetId: unit.assetId,
      items: checklistFromScope(unit.tasks, workMonth).slice(0, LIMITS.itemsPerUnit),
      photoCaptions: [],
    })),
  };
}

export function checklistProgress(items: readonly ChecklistItem[]): { answered: number; total: number } {
  return { answered: items.filter((item) => item.result !== null).length, total: items.length };
}

/**
 * Checks marked Needs work that do not say what work is needed. On such a check the note is the "work needed" line the client reads,
 * so it must be filled before the report goes out.
 */
export function workNeededMissing(items: readonly ChecklistItem[]): ChecklistItem[] {
  return items.filter((item) => item.result === "needs_work" && (item.note ?? "").trim() === "");
}

export type SendCheck = { ok: true } | { ok: false; reasons: string[] };

/**
 * What a report needs before it can be sent. A diagnostic or "other" report needs a description; a preventive maintenance
 * report needs at least one unit and an answer on every checklist item; every check marked Needs work says what work is needed;
 * a link sign-off needs the client's email.
 */
export function readyToSend(draft: ReportDraft, mode: SignoffMode): SendCheck {
  const reasons: string[] = [];
  if (draft.description === "") reasons.push("Describe the work that was done.");
  if (draft.kind === "preventive_maintenance") {
    if (draft.units.length === 0) reasons.push("Choose the equipment you worked on.");
    for (const unit of draft.units) {
      const { answered, total } = checklistProgress(unit.items);
      if (answered < total) reasons.push(`${unit.tag ?? unit.type}: ${total - answered} checklist item${total - answered === 1 ? "" : "s"} still unanswered.`);
    }
  }
  for (const unit of draft.units) {
    const unexplained = workNeededMissing(unit.items);
    if (unexplained.length > 0) reasons.push(`${unit.tag ?? unit.type}: say what work is needed for ${unexplained.map((item) => `"${item.description}"`).join(", ")}.`);
  }
  if (mode === "link" && !draft.clientEmail) reasons.push("Add the client's email to send a confirmation link.");
  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}

// ---------------------------------------------------------------------------------------------------------------------
// Who may do what
// ---------------------------------------------------------------------------------------------------------------------

export type ReportRole = "owner" | "admin" | "estimator" | "viewer" | "technician";
/** `send` finishes a report (locks it); `email_client` sends its PDF to the client, which only the office does (Felipe, 2026-12-17). */
/** `delete_draft` removes a draft for good; `archive` hides a finished report from the list (SP-19). */
export type ReportAction = "create" | "edit_draft" | "delete_draft" | "archive" | "send" | "email_client" | "view" | "export" | "manage_integrations" | "create_version" | "redact";

/**
 * Owners and admins act on every report; a technician acts only on their own, and never exports or manages integrations;
 * estimators and viewers have no access (owner's assumption of 2026-12-12, open for confirmation).
 */
export function canReport(role: ReportRole, action: ReportAction, isAuthor: boolean): boolean {
  if (role === "owner" || role === "admin") return true;
  if (role !== "technician") return false;
  if (action === "create") return true;
  if (action === "view" || action === "edit_draft" || action === "delete_draft" || action === "archive" || action === "send" || action === "create_version") return isAuthor;
  return false;
}

// ---------------------------------------------------------------------------------------------------------------------
// Numbers, links, expiry
// ---------------------------------------------------------------------------------------------------------------------

/** `TR-0142`: the number a client and the technician both read. */
export function formatReportNumber(number: number): string {
  return `TR-${String(number).padStart(4, "0")}`;
}

/** Whether a confirmation link has expired; both are ISO 8601 UTC strings of the same shape, so they compare as text. */
export function isLinkExpired(expiresAt: string, now: string): boolean {
  return now >= expiresAt;
}

// ---------------------------------------------------------------------------------------------------------------------
// Export (schema 1)
// ---------------------------------------------------------------------------------------------------------------------

export type SignoffRecord = { name: string; role: string | null; at: string; mode: "on_site" | "link" };

export type StoredReport = ReportDraft & {
  number: number;
  version: number;
  status: ReportStatus;
  technicianName: string;
  agreementNumber: string | null;
  signoff: SignoffRecord | null;
  pdfSha256: string | null;
};

/** The JSON other systems read. Field names are a contract: change them only with a new `schema`. */
export function buildReportExport(report: StoredReport) {
  return {
    schema: EXPORT_SCHEMA_VERSION,
    report: formatReportNumber(report.number),
    version: report.version,
    status: report.status,
    work_date: report.workDate,
    type: report.kind,
    technician: { name: report.technicianName },
    client: { name: report.clientName, site: report.siteAddress },
    links: { agreement: report.agreementNumber },
    summary: report.summary,
    description: report.description,
    equipment: report.units.map((unit) => ({
      tag: unit.tag,
      type: unit.type,
      model: unit.model,
      serial: unit.serial,
      checklist: unit.items.map((item) => ({ item: item.description, result: item.result, note: item.note })),
      photos: unit.photoCaptions.map((caption) => ({ caption })),
    })),
    recommended_work: report.recommendedWork,
    signoff: report.signoff ? { name: report.signoff.name, role: report.signoff.role, at: report.signoff.at, mode: report.signoff.mode } : null,
    pdf_sha256: report.pdfSha256,
  };
}

export type ReportExport = ReturnType<typeof buildReportExport>;

/** A cell safe to open in a spreadsheet: a leading = + - @ tab or return would run as a formula, so it gets a leading quote. */
export function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  const guarded = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

const CSV_HEADER = ["report", "version", "status", "work_date", "type", "client", "site", "unit_tag", "unit_type", "model", "serial", "item", "result", "note"];

/** One row per checklist item (a unit with no items still gets a row), for a spreadsheet. */
export function reportCsv(report: StoredReport): string {
  const rows: (string | number | null)[][] = [];
  for (const unit of report.units) {
    const base = [formatReportNumber(report.number), report.version, report.status, report.workDate, report.kind, report.clientName, report.siteAddress, unit.tag, unit.type, unit.model, unit.serial];
    if (unit.items.length === 0) rows.push([...base, null, null, null]);
    for (const item of unit.items) rows.push([...base, item.description, item.result, item.note]);
  }
  return [CSV_HEADER, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------------------------------------------------
// Photos

/** The types the private bucket accepts. The browser re-encodes every photo to JPEG, which drops its location data. */
export const PHOTO_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoUploadType = (typeof PHOTO_UPLOAD_TYPES)[number];
const PHOTO_EXTENSION: Record<PhotoUploadType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type PhotoCheck = { ok: true; contentType: PhotoUploadType } | { ok: false; reason: string };

/** Whether a file may be stored as a report photo: an allowed image type, not empty, not over 10 MB. */
export function validatePhotoUpload(file: { contentType: string; bytes: number }): PhotoCheck {
  const contentType = PHOTO_UPLOAD_TYPES.find((type) => type === file.contentType);
  if (!contentType) return { ok: false, reason: "Use a JPEG, PNG or WebP photo." };
  if (file.bytes < 1) return { ok: false, reason: "That photo is empty." };
  if (file.bytes > LIMITS.photoBytes) return { ok: false, reason: "That photo is over 10 MB." };
  return { ok: true, contentType };
}

/** The storage key of a photo: `<org>/<report>/<photo>.<ext>`. The id comes from the caller so this stays pure. */
export function photoStorageKey(orgId: string, reportId: string, photoId: string, contentType: PhotoUploadType): string {
  return `${orgId}/${reportId}/${photoId}.${PHOTO_EXTENSION[contentType]}`;
}

/** A caption trimmed to one line of at most 200 characters. */
export function cleanPhotoCaption(caption: string): string {
  return cleanText(caption, LIMITS.name).replace(/\s+/g, " ");
}

// ---------------------------------------------------------------------------------------------------------------------
// Retention

/** How long a company keeps a sent report's personal data before it is due for removal. The database enforces the same range. */
export const RETENTION_YEARS = { min: 1, max: 15, default: 7 } as const;

/** A whole number of years inside the range, or the reason it is not. */
export function validateRetentionYears(value: unknown): { ok: true; years: number } | { ok: false; reason: string } {
  const years = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof years !== "number" || !Number.isInteger(years) || years < RETENTION_YEARS.min || years > RETENTION_YEARS.max) {
    return { ok: false, reason: `Enter a whole number of years from ${RETENTION_YEARS.min} to ${RETENTION_YEARS.max}.` };
  }
  return { ok: true, years };
}

// ---------------------------------------------------------------------------------------------------------------------
// Tidy allowance

/** How many times a member can use "Tidy my words" in a day. A busy technician writes about 6 to 10 reports a day. */
export const TIDY_DAILY_LIMIT = 30;

/** What a member is told when the day's allowance is used up. Their own words still save. */
export const TIDY_EXHAUSTED_MESSAGE = `You've used today's ${TIDY_DAILY_LIMIT} tidy suggestions. Your own words still save fine. The allowance starts again tomorrow.`;

// ---------------------------------------------------------------------------------------------------------------------
// Sending by email (SP-13): the technician types who gets the report; no confirmation link

/** How many addresses one report can be emailed to. */
export const MAX_REPORT_RECIPIENTS = 5;

export type RecipientsCheck = { ok: true; emails: string[] } | { ok: false; reason: string };

/**
 * The addresses a report is emailed to, typed by the technician: separated by commas, semicolons, spaces or new lines; repeats dropped
 * (case ignored); one to five valid addresses.
 */
export function parseRecipients(typed: string): RecipientsCheck {
  const parts = typed.split(/[\s,;]+/).map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return { ok: false, reason: "Type the client's email address." };
  const bad = parts.find((part) => part.length > 254 || !EMAIL_SHAPE.test(part));
  if (bad) return { ok: false, reason: `"${bad.slice(0, 60)}" is not an email address.` };
  const emails = parts.filter((part, index) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index);
  if (emails.length > MAX_REPORT_RECIPIENTS) return { ok: false, reason: `Send to up to ${MAX_REPORT_RECIPIENTS} addresses.` };
  return { ok: true, emails };
}
