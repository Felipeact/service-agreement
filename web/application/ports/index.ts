import type {
  AgreementDocument,
  AgreementFilter,
  AgreementStatus,
  AgreementTemplateBody,
  AgreementTerm,
  AgreementTerms,
  EquipmentChoice,
  ScopeDraft,
  ScopeType,
  ServiceLineValue,
  TimelineEntry,
  UncoveredType,
} from "@/domain/agreement";
import type { ContractDocument, ContractParties, ContractStatus, SignatureRequestStatus, SignedDocumentKind, ContractWordingBody } from "@/domain/contract";
import type { ItemWords, OrgSettingsValue } from "@/domain/org-settings";
import type { SetupCatalogType, SetupProfileValue } from "@/domain/org-settings/setup";
import type { WebhookEvent, WebhookReport } from "@/domain/technical-reports/webhook";
import type { DraftType } from "@/domain/catalog-draft";
import type { SplitBlock } from "@/domain/contract/import";
import type { TenantLogo } from "@/domain/org-settings/logo";
import type { ImportContentType, ImportFile, ImportFilter, ReadError, ReadOutcome } from "@/domain/imports";
import type { AssetValue, ContactValue, CustomerValue, SiteFilter, SiteValue } from "@/domain/records";
import type { PipelineStage } from "@/domain/pipeline";
import type { LibraryType, TaskLibraryValue } from "@/domain/task-library";
import type { DomainEvent } from "@/domain/transition";
import type { ContractRefusal, NotEmailedReason, RenewalReason, StaleAgreement, Tenant } from "@/domain/notifications";
import type { ExpiringAgreement } from "@/domain/pipeline";
import type { CheckoutSelection, PlanKey } from "@/domain/billing";
import type { BillingOverview } from "@/domain/billing/overview";

/** Why a commit wrote nothing. Anything else is unexpected and thrown by the adapter. */
export type CommitFailure = "not_found" | "conflict" | "forbidden";

/** The status, the event and its outbox row were all written, or none of them was. */
export type CommitResult = { ok: true; eventId: string } | { ok: false; code: CommitFailure };

export type AgreementRecord = {
  status: AgreementStatus;
  /** Highest `agreement_versions.version_no`, or 0 when there is none. */
  versionNo: number;
};

export interface AgreementRepository {
  findById(id: string): Promise<AgreementRecord | null>;
  /** Writes only while the stored status still equals `expected`, otherwise `conflict`. */
  commitTransition(id: string, expected: AgreementStatus, event: DomainEvent<AgreementStatus>): Promise<CommitResult>;
}

export type ContractRecord = { status: ContractStatus };

export interface ContractRepository {
  findById(id: string): Promise<ContractRecord | null>;
  commitTransition(id: string, expected: ContractStatus, event: DomainEvent<ContractStatus>): Promise<CommitResult>;
}

export interface Clock {
  now(): Date;
}

/** An unknown email is `ok: true` too, so a caller cannot tell whether an account exists (door 2). */
export type MagicLinkResult = { ok: true } | { ok: false; code: "rate_limited" | "unavailable" };

export type EmailLinkResult = { ok: true } | { ok: false; code: "invalid_link" };

/** A wrong, used or expired code is `invalid_code`; Supabase also limits how many codes can be tried. */
export type EmailCodeResult = { ok: true } | { ok: false; code: "invalid_code" | "rate_limited" | "unavailable" };

export interface AuthGateway {
  requestMagicLink(email: string): Promise<MagicLinkResult>;
  /** Exchanges the `token_hash` from the sign-in email for a session. */
  verifyEmailLink(tokenHash: string): Promise<EmailLinkResult>;
  /**
   * Exchanges the code from the same sign-in email for a session, in the browser that asked for it. The link signs in
   * whichever browser opens it, which on a phone is often not the one the person started in (SP-9).
   */
  verifyEmailCode(email: string, code: string): Promise<EmailCodeResult>;
  /** Ends this browser's session only. */
  signOut(): Promise<void>;
}

export type MemberRole = "owner" | "admin" | "estimator" | "viewer" | "technician";

/** Who is signed in, and the org they act for (door 2). */
export type CurrentMember =
  | { status: "signed_out" }
  | { status: "no_membership"; email: string }
  | {
      status: "member";
      userId: string;
      email: string;
      orgId: string;
      orgName: string;
      /** What the member may do now: `viewer` while the company's plan has ended, so every write check refuses. */
      role: MemberRole;
      /** The role the member holds, kept for the billing page and renewal. Same as `role` unless the workspace is frozen. */
      billingRole?: MemberRole;
      /** The company's subscription has ended: read-only until it renews. */
      frozen?: boolean;
      /** The company's plan key, or `null` with no billing row, when the same read answered it; absent when it was not read. */
      plan?: string | null;
    };

export interface MemberDirectory {
  currentMember(): Promise<CurrentMember>;
}

/** One card on the pipeline board (door 1). `attention` is the label of the pill the card needs, if any. */
export type PipelineCard = {
  id: string;
  stage: PipelineStage;
  /** The agreement's own status, which tells an expiry from a refusal in the Refused column (proposal-expiry AC 34). */
  status: AgreementStatus;
  /** The agreement's site, the card's heading. */
  site: string;
  customer: string;
  number: string | null;
  versionNo: number;
  /** Whole days since the last status change. */
  ageDays: number;
  /** The business day (`YYYY-MM-DD`) of the last status change; closed cards are counted into a month by it. */
  changedOn?: string;
  attention?: string;
  visitsPerYear?: number;
  annualCents?: number;
  /** The agreement renews another one (renewal AC 34). */
  isRenewal: boolean;
};

export interface PipelineReader {
  board(): Promise<PipelineCard[]>;
  /** Accepted agreements whose term ends from `today` (`YYYY-MM-DD`) to 90 days on, earliest end first (renewal S6). */
  expiring(today: string): Promise<ExpiringAgreement[]>;
}

/** One row of the Agreements page: an agreement in any status (agreements-page door 2). */
export type AgreementListRow = {
  id: string;
  number: string | null;
  status: AgreementStatus;
  /** The pipeline stage the status and contract put it in. */
  stage: PipelineStage | null;
  site: string;
  customer: string;
  versionNo: number;
  /** From the latest version's lines; null when it has none. */
  annualCents: number | null;
  updatedAt: string;
  /** The latest version's term end (`YYYY-MM-DD`), or null. */
  termEnd: string | null;
};

export interface AgreementLister {
  /** Newest change first; `today` (`YYYY-MM-DD`) anchors the `expiring` window. */
  list(filter: AgreementFilter, today: string): Promise<AgreementListRow[]>;
}

/** Which page of a search to read: skip `offset` rows, then read at most `limit`. */
export type PageRequest = { limit: number; offset: number };

/** One page of a search, and whether another page follows it. */
export type Page<T> = { rows: T[]; hasMore: boolean };

/** The agreement search the tools use: filtered, ordered and paged by the database (newest change first). */
export interface AgreementSearch {
  search(filter: AgreementFilter & { query: string }, today: string, page: PageRequest): Promise<Page<AgreementListRow>>;
}

/** One block of a chat message: text, a tool the model wants run, a tool's answer, or a PDF the member attached. */
export type ChatBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | { type: "tool_result"; toolUseId: string; content: string; isError?: boolean }
  | { type: "pdf"; base64: string };

export type ChatMessage = { role: "user" | "assistant"; content: string | ChatBlock[] };
export type ChatTool = { name: string; description: string; inputSchema: Record<string, unknown> };

/** What the model is told about the moment: the business day, the page the member is on, their company, and whether they may write records. */
export type ChatContext = { today: string; page: string; orgName: string; canWrite: boolean };

/** One model turn: the blocks it wrote and why it stopped (`tool_use`: it wants the tools run and the answers sent back). `null` when it could not answer. */
export type ChatStep = { blocks: ChatBlock[]; stop: "end" | "tool_use" } | null;

/** The model behind Ask AI: one step of a tool-using conversation. It reads and changes nothing itself; the caller runs the tools it asks for. */
export interface AssistantChatModel {
  step(input: { context: ChatContext; messages: ChatMessage[]; tools: ChatTool[] }): Promise<ChatStep>;
}

/** The member's own record of questions asked, for the daily limit. */
export interface AssistantUsage {
  countSince(sinceIso: string): Promise<number>;
  /** What the whole company has asked this calendar month, and the date the count resets (`YYYY-MM-DD`). */
  monthUsage(): Promise<{ used: number; resetsOn: string }>;
  record(orgId: string): Promise<void>;
}

/** What the public site agent shows the model: the last turns and the question. The site's knowledge text belongs to the model adapter. */
export type SiteAgentFacts = { history: { role: "user" | "assistant"; text: string }[]; question: string };

/** Answers a visitor's question from the public site's knowledge as the model's raw JSON text; `null` when it could not. Reads and changes nothing. */
export interface SiteAgentModel {
  ask(facts: SiteAgentFacts): Promise<string | null>;
}

/** A pending sign-in request from an AI client (MCP), as the consent screen shows it. */
export type OAuthConsentRequest = { kind: "redirect"; url: string } | { kind: "consent"; clientName: string; scopes: string[]; email: string };

/** The member's consent to an AI client using the MCP endpoint as them. `null` when the request is unknown or expired. */
export interface OAuthConsent {
  details(authorizationId: string): Promise<OAuthConsentRequest | null>;
  /** Approve or deny; answers the address to send the member back to, or `null` when it failed. */
  decide(authorizationId: string, approve: boolean): Promise<string | null>;
}

/** The audit trail of AI tool calls: the tool, the door and whether it worked. Never the arguments or the answer. */
export interface ToolAudit {
  record(entry: { tool: string; source: "mcp" | "api" | "app"; ok: boolean }): Promise<void>;
}

/** An active site the New agreement form offers, with the agreement already live on it (agreements-page door 2). */
export type SiteOption = {
  id: string;
  name: string;
  customerId: string;
  customer: string;
  liveAgreement: { id: string; number: string } | null;
};

export interface SiteLister {
  listActive(): Promise<SiteOption[]>;
}

/** One row of the Sites & equipment page: a site across customers (sites-page door 1). */
export type SiteListRow = {
  id: string;
  name: string;
  address: string | null;
  customerId: string;
  customer: string;
  /** False when the site or its customer is deactivated. */
  active: boolean;
  /** Active assets only. */
  assetCount: number;
  /** Active assets by equipment type code, most units first, then by code. */
  equipment: { code: string; count: number }[];
  liveAgreement: { id: string; number: string; status: AgreementStatus } | null;
};

export interface SiteDirectory {
  /** By customer name, then site name; inactive sites and sites of inactive customers only for `showInactive`. */
  list(filter: SiteFilter): Promise<SiteListRow[]>;
}

/** A customer, site or unit the global search found (global-search door 1). */
export type SearchCustomer = { id: string; name: string };
export type SearchSite = { id: string; name: string; customerName: string; address: string | null };
export type SearchUnit = { id: string; siteId: string; unitNo: string; typeName: string; siteName: string; customerName: string };

/** At most `SEARCH_GROUP_LIMIT` hits; `more` is true when a further one matched. */
export type SearchGroup<T> = { hits: T[]; more: boolean };

export type SearchResults = {
  customers: SearchGroup<SearchCustomer>;
  sites: SearchGroup<SearchSite>;
  equipment: SearchGroup<SearchUnit>;
};

export interface RecordSearch {
  /** Active customers, sites and units whose name, address or unit number contains `query`, in the caller's org. */
  search(query: string): Promise<SearchResults>;
}

export type CustomerSummary = {
  id: string;
  name: string;
  /** The contact created first; null when the customer has none. */
  primaryContact: string | null;
  /** The primary contact id, for the Edit link; null when there is no contact. */
  primaryContactId: string | null;
  /** The primary contact phone; null when none. */
  primaryPhone: string | null;
  /** The primary contact's email; null when there is no contact or it has none. */
  primaryEmail: string | null;
  /** The numbers of the customer's agreements, newest first ("AG-1005"); agreements not yet numbered are left out. */
  agreementNumbers: string[];
  /** How many agreements the customer's sites hold, numbered or not. */
  agreementCount: number;
  /** False once deactivated (deactivation door 1). */
  active: boolean;
  /** Active sites only. */
  siteCount: number;
  /** Active assets on active sites only. */
  assetCount: number;
  /** What the customer's accepted and completed agreements are worth a year, in cents; 0 when none is priced. */
  annualCents?: number;
};

/** One customer a search found: the summary fields a search answers with, read in one database call. */
export type CustomerMatch = Pick<CustomerSummary, "id" | "name" | "primaryContact" | "primaryEmail" | "primaryPhone" | "siteCount" | "agreementCount"> & { annualCents: number };

/** The customer search the tools use: active customers only, filtered, ordered by name and paged by the database. */
export interface CustomerSearch {
  search(query: string, page: PageRequest): Promise<Page<CustomerMatch>>;
  /** The active customer of that name (case and surrounding spaces ignored), the oldest when there are several; null when none. */
  findActiveByName(name: string): Promise<{ id: string; name: string } | null>;
}

/** What a contact is for: billing (the customer's), or approver / site contact of the named site (contact-roles door 1). */
export type ContactRole = { kind: "billing" } | { kind: "approver" | "site"; site: string };

/** `roles` is always set by the customer reader; absent only in hand-built fixtures. */
export type ContactView = { id: string; name: string; email: string | null; phone: string | null; roles?: ContactRole[] };

export type CustomerSiteView = {
  id: string;
  name: string;
  address: string | null;
  contactName: string | null;
  /** Active assets only. */
  assetCount: number;
  active: boolean;
};

export type CustomerAgreementView = {
  id: string;
  siteName: string;
  number: string | null;
  versionNo: number;
  stage: PipelineStage;
  annualCents?: number;
};

export type CustomerDetail = {
  id: string;
  name: string;
  active: boolean;
  /** The customer's billing contact; null when none. */
  billingContactId?: string | null;
  contacts: ContactView[];
  sites: CustomerSiteView[];
  agreements: CustomerAgreementView[];
};

/** One contact as its edit form needs it. */
export type ContactRecord = { id: string; customerId: string; name: string; email: string | null; phone: string | null };

export interface CustomerDirectory {
  list(): Promise<CustomerSummary[]>;
  /** `null` for a malformed id, a missing row, or a row of another org. */
  detail(id: string): Promise<CustomerDetail | null>;
  /** `null` for a malformed id, a missing row, or a row of another org. */
  contact(id: string): Promise<ContactRecord | null>;
}

export type AssetView = {
  id: string;
  typeCode: string;
  typeName: string;
  unitNo: string | null;
  typeModel: string | null;
  location: string | null;
  source: "manual" | "import";
  active: boolean;
  /** The unit that replaced this removed one: its unit no, else its type code; null when none (deactivation door 4). */
  replacedBy: string | null;
};

export type SiteView = {
  id: string;
  name: string;
  address: string | null;
  customerId: string;
  customerName: string;
  active: boolean;
  customerActive: boolean;
  siteContactId: string | null;
  contactName: string | null;
  /** The contact customer emails go to, before the site contact; null when none (contact-roles door 2). */
  approverContactId?: string | null;
  approverName?: string | null;
  assets: AssetView[];
  /** The site's agreement in `draft`, `sent` or `changes_requested`, if any (agreement-builder door 2). */
  liveAgreement: { id: string; number: string; status: AgreementStatus } | null;
};

/** One asset as its edit form needs it. */
export type AssetRecord = {
  id: string;
  siteId: string;
  assetTypeId: string;
  unitNo: string | null;
  typeModel: string | null;
  location: string | null;
  active: boolean;
};

export interface SiteRegister {
  /** `null` for a malformed id, a missing row, or a row of another org. */
  get(id: string): Promise<SiteView | null>;
  /** `null` for a malformed id, a missing row, or a row of another org. */
  asset(id: string): Promise<AssetRecord | null>;
}

export type AssetTypeOption = { id: string; code: string; name: string };

/** An org type with the other ways a customer's list writes it (`asset_types.synonyms`), which import matching reads. */
export type AssetTypeWithSynonyms = AssetTypeOption & { synonyms: string[] };

export interface AssetTypeCatalog {
  /** The org's asset types with their spellings, ordered by name. */
  list(): Promise<AssetTypeWithSynonyms[]>;
  /** The trades the org services ("plumbing, electrical"), or `null` when none is recorded. Throws on a database error. */
  tradeContext(): Promise<string | null>;
}

/** The stored settings: the form's value plus when the company details were last confirmed (absent or `null`: never). */
export type OrgSettings = OrgSettingsValue & { companyConfirmedAt?: Date | null };

export type SaveSettingsResult = { ok: true } | { ok: false; code: "forbidden" | "unavailable" };

export interface OrgSettingsStore {
  get(orgId: string): Promise<OrgSettings | null>;
  /** Overwrites the org's row. Nothing updated means RLS refused: `forbidden`. */
  save(orgId: string, value: OrgSettingsValue, at: Date): Promise<SaveSettingsResult>;
}

/** The org's logo (tenant-logo doors 1 and 2): which one is stored, a signed upload for a new one, its removal, and its bytes for a document. */
export interface OrgLogo {
  /** The org's `logo_path`, `null` for none. Throws on a database error. */
  current(orgId: string): Promise<string | null>;
  /** A signed upload URL for a new key `<orgId>/<uuid>.<ext>`; the browser PUTs the bytes there (the imports pattern). */
  prepareUpload(orgId: string, ext: "png" | "jpg"): Promise<{ ok: true; path: string; signedUrl: string } | { ok: false }>;
  /** Deletes a stored logo. Never throws: a failure is logged once. */
  remove(path: string): Promise<void>;
  /** The bytes of a stored logo for a document, or `null` for no path or any failure (timeout, status, not an image, too big), logged once. */
  load(path: string | null): Promise<TenantLogo | null>;
  /** Where anyone can read a stored logo, for the customer pages and the settings preview. */
  url(path: string | null): string | null;
}

/** The pictures placed on designed template pages (rich-templates): a signed upload for a new one, its bytes for a document, its address. */
export interface TemplateImages {
  /** A signed upload URL for a new key `<orgId>/<uuid>.<ext>`; the browser PUTs the bytes there. Never throws. */
  prepareUpload(orgId: string, ext: "png" | "jpg"): Promise<{ ok: true; path: string; signedUrl: string } | { ok: false }>;
  /** The bytes of a stored picture for a document, or `null` on any failure (timeout, status, not an image, too big), logged once. */
  load(key: string): Promise<TenantLogo | null>;
  /** Where anyone can read a stored picture, for the editor and the customer page. */
  url(key: string): string;
}

/** First-login setup (first-login-setup door 1): whether an org still has it to do, what its catalog holds, and the two ways to finish. */
export interface OrgSetup {
  /** `true` while `org_settings.setup_completed_at` is null; an org with no settings row has nothing to set up. Throws on a database error. */
  isPending(orgId: string): Promise<boolean>;
  /** The org's own types with the pack each came from, ordered by name (read under RLS). Throws on a database error. */
  catalog(): Promise<SetupCatalogType[]>;
  /** Updates the profile columns, then stamps `setup_completed_at` if it is still null. Nothing updated means RLS refused: `forbidden`. */
  saveProfile(orgId: string, value: SetupProfileValue, at: Date): Promise<SaveSettingsResult>;
  /** Stamps `setup_completed_at` if it is still null and changes nothing else. */
  skip(orgId: string, at: Date): Promise<SaveSettingsResult>;
}

/**
 * Why a record write wrote nothing (door 2). `not_found`: the row or its parent is gone or in another org;
 * `in_use`: a delete another row still references; `unavailable`: anything unexpected, already logged.
 */
export type WriteFailure = "forbidden" | "not_found" | "unavailable";

export type CreateResult = { ok: true; id: string } | { ok: false; code: WriteFailure };
export type WriteResult = { ok: true } | { ok: false; code: WriteFailure };
export type DeleteResult = { ok: true } | { ok: false; code: WriteFailure | "in_use" };

/**
 * Why a deactivation or reactivation changed nothing (deactivation door 5). `in_term` and `changes_requested` name the
 * site and agreement that block it; `parent_inactive` names the customer or site to reactivate first.
 */
export type ActiveRefusal =
  | { code: WriteFailure }
  | { code: "in_term"; site: string; number: string; termEnd: string | null }
  | { code: "changes_requested"; site: string; number: string }
  | { code: "parent_inactive"; parent: string }
  | { code: "invalid_replacement" };

export type SetActiveResult = { ok: true } | ({ ok: false } & ActiveRefusal);

export interface CustomerStore {
  create(orgId: string, value: CustomerValue): Promise<CreateResult>;
  update(id: string, value: CustomerValue): Promise<WriteResult>;
  /** Deactivating also deactivates the customer's active sites; reactivating brings back the customer only. */
  setActive(id: string, active: boolean): Promise<SetActiveResult>;
}

export interface ContactStore {
  create(orgId: string, customerId: string, value: ContactValue): Promise<CreateResult>;
  update(id: string, value: ContactValue): Promise<WriteResult>;
  delete(id: string): Promise<DeleteResult>;
}

export interface SiteStore {
  create(orgId: string, customerId: string, value: SiteValue): Promise<CreateResult>;
  /** The site's customer never changes. */
  update(id: string, value: SiteValue): Promise<WriteResult>;
  /** Deactivating withdraws the site's draft or sent agreement in the same transaction. */
  setActive(id: string, active: boolean): Promise<SetActiveResult>;
}

export interface AssetStore {
  /** Writes `source = 'manual'`. */
  create(orgId: string, siteId: string, value: AssetValue): Promise<CreateResult>;
  /** Leaves `source` as it is. */
  update(id: string, value: AssetValue): Promise<WriteResult>;
  /** Assets are never deleted (deactivation door 2); a removed one may name the active unit on its site that replaced it. */
  setActive(id: string, active: boolean, replacedBy?: string | null): Promise<SetActiveResult>;
}

/**
 * `uploaded`: stored, not read yet; `parsed` / `unreadable`: read, with the outcome recorded (import-parse door 1);
 * `extracting` / `extracted`: rows are being, or have been, taken from a read file (import-extract door 2);
 * `committed`: the included rows were added to the site as assets (import-review door 2).
 */
export type ImportJobStatus = "uploading" | "uploaded" | "parsed" | "unreadable" | "extracting" | "extracted" | "committed";

/** What a commit added: assets created and rows skipped. */
export type CommitView = { added: number; skipped: number };

/** Where extraction stands on a job: chunks recorded of the total, or the rows it produced. */
export type ExtractionView = { status: "extracting"; cursor: number; total: number } | { status: "extracted"; rows: number; unmatched: number };

export type ImportJobView = {
  id: string;
  originalName: string;
  sizeBytes: number;
  status: ImportJobStatus;
  /** `null` when no email was recorded: shown as "Former member". */
  uploadedBy: string | null;
  createdAt: Date;
  /** The recorded read, or `null` until the job is read. */
  outcome: ReadOutcome | null;
  /** `null` until extraction starts. */
  extraction: ExtractionView | null;
  /** Set only on a `committed` job. */
  committed?: CommitView | null;
};

export interface ImportJobReader {
  /** The site's jobs, newest first, at most 500. */
  forSite(siteId: string): Promise<ImportJobView[]>;
}

/** One job in the Imports history: the job with the site it belongs to and that site's customer. */
export type ImportHistoryRow = ImportJobView & { site: { id: string; name: string }; customer: { id: string; name: string } };

export interface ImportHistory {
  /** The org's jobs, newest first, at most 500; `attention` is `uploading` and `unreadable` (imports-page door 1). */
  list(filter: ImportFilter): Promise<ImportHistoryRow[]>;
}

export type StartImportResult = { ok: true; jobId: string; signedUrl: string; contentType: ImportContentType } | { ok: false; code: WriteFailure };
export type ConfirmImportResult = { ok: true } | { ok: false; code: WriteFailure | "upload_missing" };

/** Import jobs and their files in the `imports` bucket, keyed `<orgId>/<jobId>` (doors 3 and 4). */
export interface ImportJobStore {
  /** Inserts the job as `uploading`, then signs an upload URL for its key. */
  start(orgId: string, siteId: string, file: ImportFile): Promise<StartImportResult>;
  /** `uploading` -> `uploaded` once the stored object exists with the declared size; an already uploaded job is ok. */
  confirmUploaded(jobId: string): Promise<ConfirmImportResult>;
  /** Deletes the row, then the object; a failed object delete is logged and still ok. A `committed` job is `locked`. */
  discard(jobId: string): Promise<DiscardImportResult>;
  /** The job's status, type and stored outcome; the file's bytes are downloaded as the member only while it is `uploaded`. */
  fileOf(jobId: string): Promise<ImportFileResult>;
  /** `uploaded` -> the outcome, compare-and-set; a job read meanwhile returns the outcome already stored. */
  recordRead(jobId: string, outcome: ReadOutcome): Promise<RecordReadResult>;
  /** Status, progress and result of extraction; the file's bytes are downloaded as the member only while `parsed` or `extracting` (import-extract door 6). */
  sourceOf(jobId: string): Promise<SourceOfResult>;
  /** Records one chunk's rows and moves the cursor in one transaction; a stale cursor answers with the stored progress. */
  /** Records one chunk's rows and adds the tokens its call used (when known) to the job's totals. */
  recordExtraction(jobId: string, expectedCursor: number | null, total: number, rows: ImportRowInput[], usage?: ExtractUsage): Promise<RecordExtractionResult>;
  /** Adds every included row to the job's site as an asset, once (import-review door 3); a repeat answers with the stored result. */
  commit(jobId: string): Promise<CommitImportResult>;
}

export type DiscardImportResult = { ok: true } | { ok: false; code: WriteFailure | "locked" };

/** What an org has started this month against its plan's AI-import allowance (plan-limits door 2). */
export type ImportAllowanceResult =
  | { ok: true; allowed: true }
  | { ok: true; allowed: false; plan: string; limit: number; used: number; resetsOn: string }
  | { ok: false; code: WriteFailure };

/** One spelling's suggested type: the catalog code it means (`null` when none fits) and how sure the model is. */
/** `newType` is the model's proposal when no catalog type fits: a short generic name and the months a visit usually falls in. */
export type TypeSuggestion = { spelling: string; typeCode: string | null; confidence: "low" | "medium" | "high"; newType?: { name: string; months: number[] } | null };
export type TypeSuggestResult = { ok: true; suggestions: TypeSuggestion[] } | { ok: false; code: "unavailable" };

/** Matches the spellings a list used that the org's types did not recognise to the org's types. */
export interface TypeSuggester {
  suggest(spellings: string[], types: { code: string; name: string }[], tradeContext: string | null): Promise<TypeSuggestResult>;
}

/**
 * What the reviewer is told about a draft, the whole agreement: each equipment type by catalog code with its unit count, its
 * standard recipe, how the current lines treat it and how many units are left out of scope; the term; the yearly total; and
 * the shop rate. Never a customer, site, contact or address.
 */
export type AgreementReviewFacts = {
  equipment: {
    code: string;
    name: string;
    units: number;
    standard: { frequency: string; minutesPerUnit: number } | null;
    current: { visitMonths: number[]; costPerVisitCents: number; typesOnLine: number } | null;
    /** Units of this type the contractor left out of this agreement. */
    leftOut: number;
  }[];
  agreement: { lineCount: number; totalPerYearCents: number; termMonths: number; termStartSet: boolean };
  rates: { hourlyRateCents: number; minimumVisitCents: number };
  tradeContext: string | null;
};

/** The reviewer's judgement: a short summary and, for each equipment type, how often and how long, and why. */
export type AgreementReview = {
  summary: string;
  types: { code: string; frequency: string; minutesPerUnit: number; reason: string }[];
};
export type AgreementReviewResult = { ok: true; review: AgreementReview } | { ok: false; code: "unavailable" };

/** Reads a draft and judges how often each equipment type should be serviced and how long it takes. Never saves. */
export interface AgreementReviewer {
  review(facts: AgreementReviewFacts): Promise<AgreementReviewResult>;
}

export interface ImportAllowance {
  /** Whether the org of this job may start another AI import this month. An org with no plan is always allowed. */
  check(jobId: string): Promise<ImportAllowanceResult>;
}

/** Why a report could not be read: the role may not see it, or the database could not answer (reporting door 3). */
export type ReportResult<T> = { ok: true; value: T } | { ok: false; code: "forbidden" | "unavailable" };

/** The tenant reports of the signed-in member's own org, read under their role (reporting door 3). Money fields are null for an estimator. */
export interface ReportReader {
  headline(range: import("@/domain/reports").ReportRange): Promise<ReportResult<import("@/domain/reports").Headline>>;
  funnel(range: import("@/domain/reports").ReportRange): Promise<ReportResult<import("@/domain/reports").FunnelRow[]>>;
  aging(range: import("@/domain/reports").ReportRange): Promise<ReportResult<import("@/domain/reports").Aging>>;
  losses(range: import("@/domain/reports").ReportRange): Promise<ReportResult<import("@/domain/reports").LossRow[]>>;
  renewals(): Promise<ReportResult<import("@/domain/reports").RenewalRow[]>>;
  revenueByCustomer(): Promise<ReportResult<import("@/domain/reports").CustomerRevenue[]>>;
  revenueByType(): Promise<ReportResult<import("@/domain/reports").TypeRevenue[]>>;
}

/** The plan and usage of the member's own org for the billing page; `null` when it cannot be read. */
export interface OrgUsageReader {
  read(): Promise<import("@/domain/billing/plan-limits").OrgUsage | null>;
}

export type CommitImportResult = ({ ok: true } & CommitView) | { ok: false; code: WriteFailure | "not_ready" | "incomplete" };

/** One extracted row as the review grid shows it (import-review door 6). */
export type ImportRowView = {
  id: string;
  position: number;
  assetTypeRaw: string | null;
  assetTypeId: string | null;
  unitNo: string | null;
  typeModel: string | null;
  location: string | null;
  confidence: ExtractConfidence;
  sourceRef: string | null;
  skipped: boolean;
  /** The asset the row became, once committed; `null` again if that asset is deleted. */
  assetId: string | null;
};

export type ImportReview = {
  job: {
    id: string;
    siteId: string;
    siteName: string;
    originalName: string;
    status: ImportJobStatus;
    committed: (CommitView & { at: Date }) | null;
  };
  /** Every row of the job in `position` order, however many. */
  rows: ImportRowView[];
};

export interface ImportReviewReader {
  /** `null` for a malformed id, a missing job, another org's, or a job neither `extracted` nor `committed`. */
  forJob(jobId: string): Promise<ImportReview | null>;
}

export type RowWriteResult = { ok: true } | { ok: false; code: WriteFailure | "locked" };

/** Writes to the rows of a job under review; a job no longer `extracted` answers `locked` (import-review door 4). */
export interface ImportRowStore {
  /** Sets the row's type, unit #, type/model and location only. */
  update(rowId: string, value: AssetValue): Promise<RowWriteResult>;
  setSkipped(rowId: string, skipped: boolean): Promise<RowWriteResult>;
  /** Types every untyped row of the job whose `normalized` `asset_type_raw` is `rawNormalized`; typed rows are never changed. */
  mapType(jobId: string, rawNormalized: string, assetTypeId: string): Promise<{ ok: true; rows: number } | { ok: false; code: WriteFailure | "locked" }>;
}

export type ExtractionProgress = { cursor: number; total: number };

export type SourceOfResult =
  | {
      ok: true;
      status: ImportJobStatus;
      contentType: ImportContentType;
      progress: ExtractionProgress | null;
      result: { rows: number; unmatched: number } | null;
      bytes: Uint8Array | null;
    }
  | { ok: false; code: WriteFailure };

export type RecordExtractionResult = { ok: true; progress: ExtractionProgress; done: boolean } | { ok: false; code: WriteFailure };

export type ExtractConfidence = "low" | "medium" | "high";

/** One row as Claude read it (import-extract door 3). */
export type ExtractedRow = {
  assetTypeRaw: string | null;
  unitNo: string | null;
  typeModel: string | null;
  location: string | null;
  confidence: ExtractConfidence;
  sourceRef: string | null;
};

/** A stored row: what Claude read, plus the org's type it matched (`null` when none). */
export type ImportRowInput = ExtractedRow & { assetTypeId: string | null };

/** The unit of one Claude call: up to 100 data rows of one table, a text-only document, or a whole PDF. */
export type ExtractChunk =
  | { kind: "rows"; table: string; header: string[]; rows: { ref: string; cells: string[] }[] }
  | { kind: "text"; text: string }
  | { kind: "pdf"; bytes: Uint8Array };

/** The tokens one Claude call used, as the API reports them. Cached input counts as input. */
export type ExtractUsage = { inputTokens: number; outputTokens: number };

export type ExtractResult = { ok: true; rows: ExtractedRow[]; usage?: ExtractUsage } | { ok: false; code: "unavailable" | "too_large" };

/**
 * Turns a chunk of a read file into candidate rows. Knows nothing about orgs, sites or customers beyond `tradeContext`,
 * the trades the list belongs to (`null` or left out: none is named).
 */
export interface AssetExtractor {
  extract(chunk: ExtractChunk, tradeContext?: string | null): Promise<ExtractResult>;
}

/** What a catalog draft is made from besides the trade name and notes: a read file's text, or a whole PDF (other-trade-draft door 1). */
export type DraftSource = { kind: "text"; text: string } | { kind: "pdf"; bytes: Uint8Array };

export type DraftResult = { ok: true; types: DraftType[] } | { ok: false; code: "unavailable" | "too_large" };

/** Drafts a catalog of types, checklists and months for a trade. Knows nothing about orgs: it receives the trade, the notes and the file only. */
export interface CatalogDrafter {
  draft(input: { trade: string; notes: string; file?: DraftSource }): Promise<DraftResult>;
}

export type SplitResult = { ok: true; blocks: SplitBlock[] } | { ok: false; code: "unavailable" | "too_large" };

/** Reads an existing contract into blocks (contract-import door 1). Knows nothing about orgs: it receives the file only. */
export interface ContractSplitter {
  split(input: { file: DraftSource }): Promise<SplitResult>;
}

export type AddDraftResult = { ok: true; added: number } | { ok: false; code: "forbidden" | "not_empty" | "invalid" | "unavailable" };

/** An equipment type the org now has: `created` is false when a type of that name already existed and was reused. */
export type EquipmentTypeRef = { id: string; code: string; name: string; created: boolean };

/** Adds one equipment type to the org's catalog, or returns the one of that name (`add_equipment_type`). Owners, admins and estimators. */
export interface EquipmentTypeCreator {
  create(orgId: string, name: string, months?: number[]): Promise<{ ok: true; type: EquipmentTypeRef } | { ok: false; code: WriteFailure }>;
}

/** Writes an accepted draft in one transaction (`add_catalog_draft`, door 2). */
export interface CatalogWriter {
  add(orgId: string, trade: string, types: DraftType[]): Promise<AddDraftResult>;
}

export type ImportFileResult =
  | { ok: true; status: ImportJobStatus; contentType: ImportContentType; outcome: ReadOutcome | null; bytes: Uint8Array | null }
  | { ok: false; code: WriteFailure };

export type RecordReadResult = { ok: true; outcome: ReadOutcome } | { ok: false; code: WriteFailure | "not_ready" };

/** One table found in a file: a sheet, a CSV, or a Word table. `ref` is what extraction copies into `source_ref`. */
export type ParsedTable = {
  /** The sheet name, `CSV`, or `Table <n>`. */
  source: string;
  header: string[];
  /** Data rows only; `ref` is `<sheet>!<row number>` or `Table <n>, row <m>`. */
  rows: { ref: string; cells: string[] }[];
};

/** A file's content in one of two shapes, whatever its format (import-parse door 3). */
export type ParsedImport = { format: "table"; tables: ParsedTable[]; text: string } | { format: "pdf"; bytes: Uint8Array };

export type ParseResult = { ok: true; parsed: ParsedImport } | { ok: false; reason: ReadError };

/** Opens a file by its content type; a file it cannot read is a `reason`, never a throw. */
export interface ImportParser {
  parse(contentType: ImportContentType, bytes: Uint8Array): Promise<ParseResult>;
}

/** One priced line of a version, with its annual amount (agreement-builder door 7). */
export type ServiceLineView = {
  id: string;
  position: number;
  description: string;
  visitsPerYear: number;
  costPerVisitCents: number;
  annualCents: number;
  /** Ascending, 1 = January; their number is `visitsPerYear` (cadence door 1). */
  visitMonths: number[];
  /** The equipment types the line covers, by name (cadence door 2). */
  equipment: { id: string; code: string; name: string }[];
};

/** What the history of a version records: who acted is a role, or the customer (versioning AC 6). */
export type VersionEventType = "sent" | "viewed" | "accepted" | "refused" | "changes_requested";
export type VersionEvent = { type: VersionEventType; at: Date; by: MemberRole | "customer" | null };

/** A version with the reason it exists (the customer's change request or a staff note), its author's role, and its events. */
export type VersionView = { versionNo: number; createdAt: Date; reason: string | null; author: MemberRole | null; events: VersionEvent[] };

/** An agreement as its page shows it: the version asked for, or the current one. */
export type AgreementDetail = {
  id: string;
  number: string;
  status: AgreementStatus;
  /** `null` when the agreement is off the board: withdrawn, or its contract voided. */
  stage: PipelineStage | null;
  site: { id: string; name: string };
  customer: { id: string; name: string };
  /** Every version, newest first, with why it exists, who made it and what happened to it (versioning door 1). */
  versions: VersionView[];
  /** The version named by the latest `agreement.sent` event, and by the latest `agreement.accepted` one (versioning door 3). */
  sentVersion: number | null;
  acceptedVersion: number | null;
  /**
   * Everything that happened to the agreement across its versions, newest first (activity-timeline). Optional in the
   * type so older fixtures compile; the reader always sets it.
   */
  timeline?: TimelineEntry[];
  /** The version `?compare=` names, with its lines, or `null` when it names none other than the shown one. */
  compare: { versionNo: number; lines: ServiceLineView[]; annualCents: number } | null;
  shown: { versionNo: number; current: boolean; lines: ServiceLineView[]; annualCents: number };
  /** The agreement is `draft` and the shown version is the current one. */
  editable: boolean;
  /**
   * What a line of the editable version can cover: the site's types with an asset, plus any type a line already
   * covers, by name (cadence AC 8). Empty when the shown version is not editable.
   */
  equipmentChoices: EquipmentChoice[];
  /**
   * What the shown version covers: live from the site while it is editable, else what the version recorded when the
   * agreement left draft (service-included door 4).
   */
  serviceScope: AgreementServiceScope;
  /** While the version is editable: each covered asset with its exclusion, and the site types no line covers. Absent otherwise. */
  scopeDraft?: ScopeDraft;
  /** The terms the shown version was sent with; `null` while it is editable or when it recorded none (customer-portal door 3). */
  terms: AgreementTerms | null;
  /** The shown version's start, months and end (term-dates door 1). */
  term: AgreementTerm;
  /** The last day the shown version can be decided, `YYYY-MM-DD`, or `null` when it was never sent (proposal-expiry door 1). */
  validUntil: string | null;
  /**
   * The body of the template version the shown version is pinned to; the system body when it has no pin (agreement-templates door 3).
   * Optional in the type so older fixtures compile (absent draws as the system template); the reader sets it and throws when a pin cannot be read.
   */
  template?: AgreementTemplateBody;
  /**
   * The template version the shown version is pinned to; `null` when nobody pinned it, which reads as the system template. Absent in
   * an older fixture. The picker on a draft selects this one (agreement-template-switch).
   */
  templateVersionId?: string | null;
  /**
   * The live customer link of the shown version, when the agreement is `sent` and the version is the current one:
   * when the customer first opened it, or `null` for not yet. `null` too when there is no live link. The link itself
   * is never readable (customer-portal door 1).
   */
  portalLink: { firstViewedAt: Date | null } | null;
  /**
   * Whether the link email of the shown version went out, when the agreement is `sent` and the version is the current
   * one: the `customer_link` notification of its `agreement.sent` event, or `{ status: "pending" }` while there is none
   * (outbox-dispatch AC 30). `null` otherwise.
   */
  linkEmail: LinkEmailView | null;
  /** The agreement this one renews, and the one that renews it (renewal door 1), or `null`. */
  renews: { id: string; number: string } | null;
  renewedBy: { id: string; number: string } | null;
  /**
   * The contract of the latest version, or `null` (contract-generation AC 9). Optional in the type so older fixtures
   * compile; the reader always sets it.
   */
  contract?: ContractLink | null;
  /**
   * Who would sign if staff generated the contract now, only for an `accepted` agreement with no contract and a site
   * with somebody who has an email; `null` otherwise (contract-generation AC 2, door 6).
   */
  signer?: { name: string; email: string } | null;
};

/** The contract of an agreement's version, as the agreement page links it. */
export type ContractLink = { id: string; status: ContractStatus };

export type LinkEmailView =
  | { status: "sent"; to: string; sentAt: Date }
  | { status: "not_sent"; reason: NotEmailedReason }
  | { status: "pending" };

export type AgreementServiceScope = { source: "live" | "frozen"; takenAt: Date | null; types: ScopeType[] } | { source: "not_recorded" };

/** What a draft's scope leaves out, and the way to change it (p0-launch-fixes doors 1 and 2). */
export interface AgreementScopeStore {
  /** The site's active equipment types that no line of the agreement's current version covers. Throws on a database error. */
  uncovered(agreementId: string): Promise<UncoveredType[]>;
  /** Leaves one asset out of the agreement's current draft version, or puts it back. `locked`: it is no longer an editable draft. */
  setExcluded(agreementId: string, assetId: string, excluded: boolean): Promise<{ ok: true } | { ok: false; code: "forbidden" | "locked" | "not_found" | "unavailable" }>;
}

export interface AgreementReader {
  /**
   * `null` for a malformed id, a missing row, or a row of another org. An unknown `versionNo` shows the current version.
   * `compareNo` names a second version to read the lines of; it is ignored when it is the shown one or no version.
   */
  get(id: string, versionNo?: number, compareNo?: number): Promise<AgreementDetail | null>;
}

export type CreateAgreementResult =
  | { ok: true; id: string }
  | { ok: false; code: WriteFailure }
  | { ok: false; code: "open_exists"; agreementId: string; number: string }
  | { ok: false; code: "plan_limit"; plan: string; limit: number; used: number }
  /** `create_agreement` raised `22023`: the version is not an agreement template of the org or the system (agreement-templates AC 5). */
  | { ok: false; code: "invalid_template" };

export interface AgreementStore {
  /**
   * Numbers the agreement and creates version 1 in one transaction (`create_agreement`, door 3). `templateVersionId` pins the
   * new version to that template version and copies its preset lines (agreement-templates AC 24); without it nothing is sent.
   */
  create(siteId: string, templateVersionId?: string): Promise<CreateAgreementResult>;
  /**
   * Pins the current version of a draft to another template version (`set_agreement_template`, agreement-template-switch). Only the
   * pin changes. `locked`: the agreement is no longer a draft; `invalid_template`: not an agreement template of the org or the system.
   */
  setTemplate(agreementId: string, templateVersionId: string): Promise<{ ok: true } | { ok: false; code: "forbidden" | "not_found" | "locked" | "invalid_template" | "unavailable" }>;
}

/** An agreement template as the Templates screen lists it: the template and its latest version (agreement-templates S3). */
export type AgreementTemplateSummary = {
  id: string;
  /** The latest version's id: what Use template pins a new agreement to. */
  versionId: string;
  versionNo: number;
  /** When the latest version was written. */
  updatedAt: Date;
  /** The system template (no org): readable by everyone, editable by no one. */
  system: boolean;
  body: AgreementTemplateBody;
};

export type TemplateFailure = "forbidden" | "invalid" | "name_taken" | "not_found" | "unavailable";

export interface AgreementTemplateReader {
  /** The non-archived agreement templates RLS shows the member (the org's own and the system one), by name. */
  list(): Promise<{ ok: true; templates: AgreementTemplateSummary[] } | { ok: false; code: "unavailable" }>;
}

export interface AgreementTemplateStore {
  /** `save_agreement_template`: a new template when `templateId` is null, else the next version of that one. */
  save(templateId: string | null, body: AgreementTemplateBody): Promise<{ ok: true; templateId: string; versionNo: number } | { ok: false; code: TemplateFailure }>;
  /** `archive_agreement_template`: the template leaves the list, its versions stay. */
  archive(templateId: string): Promise<{ ok: true } | { ok: false; code: TemplateFailure }>;
}

export type ContractWordingFailure = "forbidden" | "invalid" | "unavailable";

/** What the contract wording editor opens on: the org's own latest wording, or the system wording while it has none (block-editor AC 41). */
export type ContractWordingRead = { ok: true; body: ContractWordingBody; own: boolean } | { ok: false; code: "unavailable" };

export interface ContractWordingReader {
  read(): Promise<ContractWordingRead>;
}

export interface ContractWordingStore {
  /** `save_contract_template`: the org's contract template on the first call, its next version after. */
  save(body: ContractWordingBody): Promise<{ ok: true; templateId: string; versionNo: number } | { ok: false; code: ContractWordingFailure }>;
}

export type AddServiceLineResult = { ok: true; id: string } | { ok: false; code: WriteFailure | "locked" | "too_many" };
export type ServiceLineWriteResult = { ok: true } | { ok: false; code: WriteFailure | "locked" };

/** Lines of the current version of a draft; anything else answers `locked` (door 4). */
export interface ServiceLineStore {
  /** Adds after the last line of the agreement's current version. */
  add(agreementId: string, value: ServiceLineValue): Promise<AddServiceLineResult>;
  update(lineId: string, value: ServiceLineValue): Promise<ServiceLineWriteResult>;
  remove(lineId: string): Promise<ServiceLineWriteResult>;
}

export type AgreementTermWriteResult = { ok: true } | { ok: false; code: WriteFailure | "locked" | "invalid" };

/** The term of the current version of a draft, through `save_agreement_term` (term-dates door 3); anything else is `locked`. */
export interface AgreementTermStore {
  save(agreementId: string, term: { start: string; months: number }): Promise<AgreementTermWriteResult>;
}

export type VersionNoteWriteResult = { ok: true } | { ok: false; code: WriteFailure | "locked" | "invalid" };

/** The staff note of the current version of a draft, through `save_version_note` (versioning door 1); anything else is `locked`. */
export interface VersionNoteStore {
  save(agreementId: string, note: string): Promise<VersionNoteWriteResult>;
}

/** Turns the content of one agreement into a PDF (agreement-pdf door 2). Rejects when it cannot render. */
export interface DocumentRenderer {
  renderAgreement(document: AgreementDocument): Promise<Uint8Array>;
}

/** Turns one contract into a PDF. A port of its own: `DocumentRenderer`'s body is pinned (C874) and stays small (ISP). */
export interface ContractRenderer {
  renderContract(document: ContractDocument): Promise<Uint8Array>;
}

/** What the contract page and its PDF read about one contract (contract-generation S2). */
export type ContractDetail = {
  id: string;
  status: ContractStatus;
  agreementId: string;
  versionNo: number;
  number: string;
  createdAt: Date;
  /** `null` when the contract recorded no parties (stored `{}`). */
  parties: ContractParties | null;
  /**
   * The wording of the template version this contract was made from (contract-templates door 2). Optional in the type so older
   * fixtures compile (they mean the system wording); the reader always sets it, and throws rather than leave it out.
   */
  template?: ContractWordingBody;
  /**
   * The newest signature request of the contract, or `null` when none was ever begun (signature-provider AC 7, AC 11).
   * Optional in the type so older fixtures compile; the reader always sets it.
   */
  signing?: { requestId: string; status: SignatureRequestStatus } | null;
  /**
   * What the webhook stored for the newest request once both parties signed: the two files (never their bytes) and what each
   * signer did, or `null` while the request is not `completed` (signature-webhook S5). Optional in the type so older fixtures compile.
   */
  signed?: SignedCopyView | null;
  /**
   * Whether W2b emailed the customer's signer the signing link: the `customer_signing_link` notification of the latest
   * `contract.sent_for_signature` event, or `null` for a contract never sent (contract-automation AC 13). Optional so older fixtures compile.
   */
  signingLinkEmail?: LinkEmailView | null;
};

/** The signed copy as the contract page shows it: files by kind and signers by role. */
export type SignedCopyView = {
  documents: { kind: SignedDocumentKind; sizeBytes: number; sha256: string }[];
  signers: { role: SignerRole; name: string; signedAt: Date | null; ip: string | null }[];
};

/** `null` for a malformed id, a missing row, or a row of another org. */
export interface ContractReader {
  get(id: string): Promise<ContractDetail | null>;
}

/** Why a contract was not generated: the five refusals of `create_contract`, then the usual write failures. */
export type GenerateContractFailure = "not_accepted" | "auto_renewal" | "site_inactive" | "no_term_start" | "no_signer" | WriteFailure;

export type GenerateContractResult = { ok: true; id: string } | { ok: false; code: GenerateContractFailure };

/** Creates the contract of an accepted agreement and freezes its parties, in one call (`create_contract`, door 2). */
export interface ContractStore {
  create(agreementId: string): Promise<GenerateContractResult>;
}

/** Why a send or a new link wrote nothing. Anything else is unexpected and thrown by the adapter. */
export type PortalWriteFailure = "conflict" | "forbidden" | "not_found";

export type SendAgreementResult = { ok: true } | { ok: false; code: PortalWriteFailure | "no_lines" | "no_term_start" };
export type ReissueLinkResult = { ok: true } | { ok: false; code: PortalWriteFailure };

/** Moves a draft to sent, freezes it and creates its customer link in one transaction (customer-portal door 2). */
export interface AgreementSender {
  /** `tokenSealed` is the same token sealed with `PORTAL_LINK_KEY` (outbox-dispatch door 5); without it the link stores none. */
  send(agreementId: string, tokenHash: string, event: DomainEvent<AgreementStatus>, tokenSealed?: string): Promise<SendAgreementResult>;
}

/** Replaces the live link of a sent agreement's current version (customer-portal door 2). */
export interface PortalLinkStore {
  reissue(agreementId: string, tokenHash: string, tokenSealed?: string): Promise<ReissueLinkResult>;
}

/** A new link's secret and the SHA-256 hex the database keeps instead of it (customer-portal door 1). */
export interface PortalTokens {
  create(): { token: string; hash: string };
  hash(token: string): string;
  /** The token encrypted with the app-only `PORTAL_LINK_KEY`, `v1.<iv>.<ciphertext+tag>` (outbox-dispatch door 5). Throws without the key. */
  seal(token: string): string;
  /** The token back from `seal`; throws for another key or a changed value. */
  unseal(sealed: string): string;
}

/** Everything the review page and PDF read about one link, as `public.portal_view` returns it (door 2). `null` for an unknown link. */
export type PortalView = {
  link: { versionNo: number; current: boolean; revoked: boolean; revokedAt: Date | null; firstViewedAt: Date | null };
  agreement: { number: string; status: AgreementStatus };
  tenant: { name: string; address: string | null; phone: string | null; accent: string | null; words: ItemWords; logoPath?: string | null } | null;
  customer: { name: string };
  site: { name: string };
  lines: {
    description: string;
    visitsPerYear: number;
    costPerVisitCents: number;
    annualCents: number;
    visitMonths: number[];
    equipment: { code: string; name: string }[];
  }[];
  annualCents: number;
  scope: unknown;
  terms: AgreementTerms | null;
  /** The version's term (term-dates door 7). */
  term: AgreementTerm;
  /** The last day the version can be decided, `YYYY-MM-DD`, or `null` for no bound (proposal-expiry door 7). */
  validUntil: string | null;
  /**
   * `template` of `portal_view`: the frozen version's pinned template body, as the database holds it. Absent in an older fixture (the system
   * template); `portalDocument` validates it and fails when it is missing or invalid (agreement-templates AC 14).
   */
  template?: unknown;
  /** Today in America/Vancouver as the database read it, `YYYY-MM-DD`; `null` when the document carries none. */
  today: string | null;
  decision: { status: "accepted" | "refused" | "changes_requested"; decidedAt: Date; reason: string | null } | null;
};

/** Reads one link by the hash of its token and writes nothing. */
export interface PortalReader {
  view(tokenHash: string): Promise<PortalView | null>;
}

/** What `portal_decide` answered: done, or the link is no longer open for a decision (`40001`, `P0002`). */
export type PortalDecideResult = { ok: true } | { ok: false; code: "not_open" };

/** Records the customer's decision on a link (customer-portal door 2, 9). Rejects on anything unexpected. */
export interface PortalDecider {
  decide(tokenHash: string, event: DomainEvent<AgreementStatus>): Promise<PortalDecideResult>;
}

/** Stamps the link's first view and writes `agreement.viewed`; a later call writes nothing (door 2, 9). */
export interface PortalViewRecorder {
  record(tokenHash: string): Promise<void>;
}

/** A callback from n8n as it arrived: the raw body and its two signature headers (outbox-dispatch door 2). */
export type SignedCallback = { body: string; timestamp: string; signature: string };

type MessageBase = { notificationId: string; to: string[]; tenant: Tenant };

/** One email `automation_claim` decided to send, with what it needs (outbox-dispatch Landing 11). */
export type NotificationMessage =
  | (MessageBase & {
      kind: "customer_link" | "customer_reminder";
      replyTo: string | null;
      agreement: { id: string; number: string };
      site: { name: string };
      annualCents: number;
      tokenSealed: string;
      reminder: "day3" | "day7" | null;
    })
  | (MessageBase & {
      kind: "staff_decision";
      agreement: { id: string; number: string };
      customer: { name: string };
      decision: "refused" | "changes_requested";
      reason: string | null;
    })
  | (MessageBase & { kind: "staff_stale"; orgId: string; agreements: StaleAgreement[] })
  /** W7's messages carry their own key, `w7:<renewalId>:customer` or `:staff` (renewal door 6). */
  | (MessageBase & {
      kind: "customer_renewal";
      idempotencyKey: string;
      agreement: { id: string; number: string };
      renews: { number: string };
      site: { name: string };
      oldAnnualCents: number;
      annualCents: number;
      appliedPct: number;
      term: { start: string; end: string; months: number };
    })
  | (MessageBase & {
      kind: "staff_renewal";
      idempotencyKey: string;
      agreement: { id: string; number: string };
      renews: { number: string; termEnd: string };
      site: { name: string };
      customer: { name: string };
      reason: RenewalReason;
      cpiPct: number | null;
    })
  /** W8's message carries its own key, `w8:<eventId>` (proposal-expiry door 6). */
  | (MessageBase & {
      kind: "staff_expired";
      idempotencyKey: string;
      agreement: { id: string; number: string };
      customer: { name: string };
      site: { name: string };
      validUntil: string;
    })
  /** W2a's message (contract-automation door 1); `contract` is null and `refusal` set when a rule refused. */
  | (MessageBase & {
      kind: "staff_contract_ready";
      agreement: { id: string; number: string };
      site: { name: string };
      contract: { id: string } | null;
      refusal: ContractRefusal | null;
    })
  /** W2b's message: the customer signer's name and the signing link sealed with `SIGNING_LINK_KEY`. */
  | (MessageBase & {
      kind: "customer_signing_link";
      agreement: { id: string; number: string };
      site: { name: string };
      signerName: string;
      linkSealed: string;
    })
  /** W4's party message carries its own key, `w4:<eventId>:copy:<role>`, and the two stored documents as base64. */
  | (MessageBase & {
      kind: "contract_signed_copy";
      idempotencyKey: string;
      agreement: { id: string; number: string };
      site: { name: string };
      signerName: string;
      documents: { kind: "signed" | "audit_log"; contentBase64: string }[];
    })
  | (MessageBase & {
      kind: "staff_contract_signed";
      idempotencyKey: string;
      agreement: { id: string; number: string };
      contract: { id: string };
      site: { name: string };
      customer: { name: string };
    });

export type ClaimDecision =
  | { decision: "send"; messages: NotificationMessage[] }
  | { decision: "skip"; reason: string }
  | { decision: "duplicate" }
  | { decision: "in_flight" };

/** A refused callback: `42501` bad or stale signature, `22023` malformed body, `P0002` unknown event or agreement. */
export type CallbackFailure = "unauthorized" | "malformed" | "not_found";

export type ClaimResult = ({ ok: true } & ClaimDecision) | { ok: false; code: CallbackFailure };

export type NotificationOutcome =
  | { id: string; outcome: "sent"; providerMessageId: string }
  | { id: string; outcome: "failed"; error: string }
  | { id: string; outcome: "skipped"; reason: "reserved_domain" };

/** The signed callbacks the database verifies itself (`automation_claim`, `automation_complete`, door 3). */
export interface AutomationCallbacks {
  /** Throws on anything other than the three refusals. */
  claim(callback: SignedCallback): Promise<ClaimResult>;
  /** Records what happened to the claimed notifications; throws on any error. */
  complete(callback: SignedCallback, results: NotificationOutcome[]): Promise<void>;
}

/** One transactional email (outbox-dispatch door 7). `idempotencyKey` makes a resend after a crash a no-op. */
export type EmailMessage = {
  to: string[];
  fromName: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
  /** Files sent with the email (contract-automation door 4): `contentBase64` is the bytes, as the provider takes them. */
  attachments?: { filename: string; contentBase64: string }[];
};

/** `reserved_domain`: a recipient on a reserved domain, refused before any request (AC 22). */
export type EmailSendResult = { ok: true; providerMessageId: string } | { ok: false; code: "rejected" | "unavailable" | "reserved_domain" };

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailSendResult>;
}

/** Who signs a contract: the customer first, then the contractor (signature-provider door 1). */
export type SignerRole = "customer" | "contractor";

export type SignatureSigner = { role: SignerRole; name: string; email: string };

export type SignatureRequestInput = {
  contractId: string;
  /** The agreement number, which names the document `<number>-contract.pdf`. */
  number: string;
  pdf: Uint8Array;
  /** Customer first, then contractor. */
  signers: [SignatureSigner, SignatureSigner];
};

/** `rejected`: the provider will not take this document. `unavailable`: worth another try. `not_configured`: no key or URL. */
export type SignatureFailure = "rejected" | "unavailable" | "not_configured";

export type SignatureRequestResult =
  | { ok: true; submissionId: string; signers: { role: SignerRole; submitterId: string; embedSrc: string }[] }
  | { ok: false; code: SignatureFailure };

/** Gets a document signed by two parties, in order, with an embeddable signing link for each (signature-provider door 1). */
export interface SignatureProvider {
  createRequest(input: SignatureRequestInput): Promise<SignatureRequestResult>;
  /** Archives a request at the provider. Never throws. */
  void(submissionId: string): Promise<{ ok: true } | { ok: false; code: SignatureFailure }>;
}

/** One call of `public.signature_webhook`: what it answered, or why it refused (signature-webhook door 1). */
export type WebhookAnswer =
  | { outcome: "applied" | "duplicate" }
  | { outcome: "ignored"; reason: "event_not_handled" | "unknown_submission" | "signer_mismatch" | "request_closed" }
  | { outcome: "documents_needed"; documents: { kind: SignedDocumentKind; url: string }[] };

export type WebhookCallResult = { ok: true; answer: WebhookAnswer } | { ok: false; code: "unauthorized" | "malformed" };

/** The two files of a second call, `content` in base64. */
export type WebhookDocument = { kind: SignedDocumentKind; content: string };

/** DocuSeal's signed delivery, handed to the database to verify and apply. Anything but the two refusals is thrown. */
export interface SignatureWebhooks {
  receive(input: { body: string; signature: string; documents?: WebhookDocument[] }): Promise<WebhookCallResult>;
}

/**
 * One call of `public.stripe_receive_event` (billing-checkout door 3): what it answered, or why it refused. Anything else is thrown.
 * `provisionedEmail` is present only when this call created a workspace, and holds the owner's address (workspace-provisioning door 3).
 */
export type StripeEventCall =
  | { ok: true; outcome: string; provisionedEmail?: string }
  | { ok: false; code: "unauthorized" | "malformed" | "unconfigured" };

/** Stripe's signed delivery, handed to the database to verify and keep once. The database alone holds the webhook secret. */
export interface StripeEvents {
  receive(input: { body: string; signature: string }): Promise<StripeEventCall>;
}

export type ReceiveStripeEventResult =
  | { ok: true; outcome: "recorded" | "duplicate" | "ignored" }
  | { ok: false; code: "unauthorized" | "malformed" | "unavailable" };

export type SignedFilesResult =
  | { ok: true; files: { kind: SignedDocumentKind; bytes: Uint8Array }[] }
  | { ok: false; code: "rejected" | "unavailable" };

/** Downloads the signed contract and its audit log from the provider's file host (signature-webhook door 5). Never throws. */
export interface SignedDocuments {
  fetch(documents: { kind: SignedDocumentKind; url: string }[]): Promise<SignedFilesResult>;
}

/** What the route answers for one delivery. */
export type ReceiveSignatureEventResult =
  | { ok: true; outcome: "applied" | "duplicate" | "ignored"; reason?: string }
  | { ok: false; code: "unauthorized" | "malformed" | "unavailable" };

export type SignedCopy = { bytes: Uint8Array; sha256: string };

/** A stored signed file of a contract for a member of its org, or `null` (signature-webhook door 6). */
export interface SignedCopyReader {
  get(contractId: string, kind: SignedDocumentKind): Promise<SignedCopy | null>;
}

export interface TaskLibraryReader {
  /** The org's equipment types by name, each with its default visit months and its tasks in position order, at most 500 (task-library-page door 1). */
  list(): Promise<LibraryType[]>;
}

export type SaveLibraryResult = { ok: true } | { ok: false; code: WriteFailure };

/** Why a type add, rename, removal or reset changed nothing (type-editor Surface). */
export type TypeFailure = WriteFailure | "conflict" | "invalid" | "in_use" | "no_pack";
export type TypeResult = { ok: true } | { ok: false; code: TypeFailure };
export type CreateTypeResult = { ok: true; code: string } | { ok: false; code: TypeFailure };

export interface TaskLibraryStore {
  /** Replaces the type's default months and its whole checklist in one transaction (task-library-page doors 2 and 3). */
  save(typeCode: string, value: TaskLibraryValue): Promise<SaveLibraryResult>;
  /** Adds a type to the org; its code is made from the name and returned (type-editor doors 4 and 5). */
  createType(orgId: string, name: string): Promise<CreateTypeResult>;
  /** Changes the name only; the code never changes. */
  renameType(typeCode: string, name: string): Promise<TypeResult>;
  /** Removes a type and its tasks while no asset, service line or import row uses it. */
  removeType(typeCode: string): Promise<TypeResult>;
  /** Restores a seeded type's name, default months and checklist from its pack. */
  resetType(typeCode: string): Promise<TypeResult>;
}

/** One member of the signed-in member's org, as the roster lists them (members-page door 4). */
export type MemberRow = { userId: string; email: string; role: MemberRole; joinedAt: Date };

/** An invitation not yet accepted, expired ones included (members-page door 1). */
export type InvitationRow = { id: string; email: string; role: MemberRole; invitedAt: Date; expiresAt: Date };

export interface MemberRoster {
  /** Every member of the org, owner first, at most 500. Throws on an unexpected error. */
  members(): Promise<MemberRow[]>;
  /** Pending invitations, newest first, at most 500; refused to anyone but an owner or admin. Throws on an error. */
  invitations(): Promise<InvitationRow[]>;
}

/** Why a membership write was refused; `unavailable` is anything unexpected, already logged. */
export type MemberFailure = "forbidden" | "not_found" | "unavailable" | "owner_only" | "last_owner" | "self" | "already_member" | "invalid";

export type InviteResult = { ok: true; id: string } | { ok: false; code: Extract<MemberFailure, "invalid" | "already_member" | "owner_only" | "forbidden" | "unavailable"> };
export type RevokeResult = { ok: true } | { ok: false; code: Extract<MemberFailure, "not_found" | "forbidden" | "unavailable"> };
export type ChangeMemberResult = { ok: true } | { ok: false; code: Extract<MemberFailure, "owner_only" | "last_owner" | "self" | "not_found" | "forbidden" | "unavailable"> };

/** The only writers of memberships and invitations: one rpc each, the rules live in the database (members-page door 4). */
export interface MemberAdmin {
  invite(email: string, role: MemberRole): Promise<InviteResult>;
  revoke(invitationId: string): Promise<RevokeResult>;
  setRole(userId: string, role: MemberRole): Promise<ChangeMemberResult>;
  remove(userId: string): Promise<ChangeMemberResult>;
}

/** Asks Supabase Auth to email a sign-in link and create the login if it does not exist (members-page Flow hop 4). */
export interface InvitationLinkSender {
  send(email: string): Promise<{ ok: true } | { ok: false; code: "rate_limited" | "unavailable" }>;
}

/** Turns the signed-in user's live invitation into a membership; the number accepted, 0 when none (door 3). Never throws. */
export interface InvitationAcceptor {
  acceptInvitations(): Promise<number>;
}

/** Why a send for signature, or one of its steps, wrote nothing. `unavailable` is anything unexpected, already logged. */
export type BeginSignatureFailure = "forbidden" | "not_found" | "not_pending" | "parties_missing" | "invalid_name" | "already_open" | "unavailable";

export type SignerEmbed = { role: SignerRole; submitterId: string; embedSealed: string };

/** The three writers of a signature request, each one call to its function (signature-provider door 3). */
export interface SignatureStore {
  /** Claims the contract: a `creating` request with both signers. The customer's token hash is the only part of the link the database learns. */
  begin(contractId: string, contractorName: string, customerTokenHash: string): Promise<{ ok: true; requestId: string } | { ok: false; code: BeginSignatureFailure }>;
  /** Stores what the provider answered and opens the request. */
  complete(
    requestId: string,
    submissionId: string,
    signers: SignerEmbed[],
    customerLinkSealed: string,
    documentSha256: string,
  ): Promise<{ ok: true } | { ok: false; code: "unavailable" }>;
  /** Marks a request that never reached the provider `failed`. A repeat changes nothing. Never throws. */
  fail(requestId: string): Promise<void>;
}

/** What `sendForSignature` answers: the customer's address, once, or why nothing was sent. */
export type SendForSignatureResult = { ok: true; link: string } | { ok: false; code: BeginSignatureFailure | SignatureFailure };

/** Why a signing secret was not returned. */
export type SigningSecretFailure = "forbidden" | "not_found" | "not_client_signed" | "no_request" | "unavailable";

export type SigningSecretResult = { ok: true; sealed: string } | { ok: false; code: SigningSecretFailure };

/** The two sealed values staff read back: the customer's link and the contractor's embed (doors 3, 4). */
export interface SigningSecrets {
  customerLink(contractId: string): Promise<SigningSecretResult>;
  contractorSource(contractId: string): Promise<SigningSecretResult>;
}

/** What `/sign/<token>` reads, as `public.signature_view` returns it. `embedSealed` is `null` unless the form may be shown. */
export type SigningView = {
  tenant: { name: string; address: string | null; phone: string | null; accent: string | null; logoPath?: string | null } | null;
  agreementNumber: string;
  signerName: string;
  contractStatus: ContractStatus;
  requestStatus: SignatureRequestStatus;
  embedSealed: string | null;
};

/** `null` for an unknown hash. */
export interface SigningReader {
  view(tokenHash: string): Promise<SigningView | null>;
}

/** The contract as the renderer draws it, with the agreement number (signature-provider Flow hop 3). `null` when there is nothing to draw. */
export interface ContractDocuments {
  load(contractId: string, orgId: string): Promise<{ number: string; document: ContractDocument } | null>;
}

/** What the checkout seam answers (pricing-page door 3). `url` is where the visitor goes next. */
export type CheckoutResult = { ok: true; url: string } | { ok: false; code: "not_configured" | "unavailable" };

/** Begins a trial for a validated selection. The Stripe adapter (billing-checkout) is its first real implementation. */
export interface CheckoutStarter {
  start(selection: CheckoutSelection): Promise<CheckoutResult>;
}

/**
 * Whether an email already belongs to an org: a membership, or a live invitation, anywhere (checkout-email-in-use door 1).
 * The email is already lower-cased and trimmed. Throws on a database error or an answer it does not know.
 */
export interface WorkspaceEmailCheck {
  inUse(email: string): Promise<boolean>;
  /** Whether a workspace already carries this company name (names compare without case or extra spaces). */
  companyInUse(name: string): Promise<boolean>;
}

/**
 * Whether a paid workspace is built, as the page Stripe returns the visitor to reads it (workspace-pending-state door 2).
 * Anonymous, by Checkout session id; an unknown id is `pending`. Throws on a database error or an answer it does not know.
 */
export interface WorkspaceStatusReader {
  forSession(sessionId: string): Promise<"pending" | "ready" | "refused">;
}

/** What a signed-in person with no membership is told about their own paid checkout (door 3). Throws like the reader above. */
export interface MemberWorkspaceReader {
  mine(): Promise<"none" | "pending" | "refused">;
}

/** What an org bought, as its managers read it (billing-portal door 1, extended by billing-page with the subscription id). */
export type OrgBillingValue = { customerId: string; subscriptionId: string; plan: PlanKey; seats: number };

export interface OrgBilling {
  /** The org's subscription, read as the signed-in member under RLS; `null` when it has none. Throws on a database error. */
  get(orgId: string): Promise<OrgBillingValue | null>;
}

/** The two Stripe ids every billing call needs; they come from `org_billing`, never from the browser. */
export type StripeIds = { customerId: string; subscriptionId: string };

export type GatewayFailure = "not_configured" | "unavailable";

/** Everything the in-app billing page reads from or writes to Stripe, behind one port (billing-page door 2). */
export interface BillingGateway {
  overview(ids: StripeIds): Promise<{ ok: true; overview: BillingOverview } | { ok: false; code: GatewayFailure }>;
  /** A SetupIntent for the customer; the client secret lets Stripe's embedded field collect the card. */
  startCardUpdate(ids: StripeIds): Promise<{ ok: true; clientSecret: string } | { ok: false; code: GatewayFailure }>;
  /** Reads the SetupIntent itself, requires it succeeded for this customer, then makes its card the default (door 3). */
  finishCardUpdate(ids: StripeIds, setupIntentId: string): Promise<{ ok: true } | { ok: false; code: GatewayFailure | "mismatch" }>;
  /** Ends the subscription at the end of the current period; repeating it changes nothing. */
  cancel(ids: StripeIds): Promise<{ ok: true } | { ok: false; code: GatewayFailure }>;
  /** Clears an end set by `cancel`; repeating it changes nothing. */
  resume(ids: StripeIds): Promise<{ ok: true } | { ok: false; code: GatewayFailure }>;
  /**
   * Moves the subscription's plan item to `plan` and its seat item to `extraSeats`, prorated (plan-change door 1). `changed` is false when
   * Stripe already holds exactly that. `unsupported`: no item is tagged as the plan item, so none is guessed.
   */
  changePlan(ids: StripeIds, change: { plan: PlanKey; extraSeats: number }): Promise<{ ok: true; changed: boolean } | { ok: false; code: GatewayFailure | "unsupported" }>;
  /** A Checkout for the org's existing customer that starts a new subscription; its metadata names the org so the webhook thaws it. */
  startRenewal(renewal: { orgId: string; customerId: string; plan: PlanKey; seats: number }): Promise<{ ok: true; url: string } | { ok: false; code: GatewayFailure }>;
}

/** Records the plan and seat count on `org_billing` as the signed-in member, through `set_org_plan` (plan-change door 2). */
export interface OrgPlanRecorder {
  record(plan: PlanKey, seats: number): Promise<{ ok: true } | { ok: false; code: "forbidden" | "not_found" | "unavailable" }>;
}

/** One row of the technical-reports list. No money, no private notes. */
export type ReportSummary = {
  id: string;
  number: number;
  version: number;
  status: import("@/domain/technical-reports").ReportStatus;
  kind: import("@/domain/technical-reports").ReportKind;
  clientName: string;
  siteAddress: string | null;
  workDate: string;
  authorName: string;
  unitCount: number;
  /** Put away by the office or its technician (SP-19). Missing (before the archive migration) reads as false. */
  archived?: boolean;
};

/** A report as the editor and the detail page read it. */
export type ReportRecord = import("@/domain/technical-reports").StoredReport & {
  id: string;
  authorId: string;
  customerId: string | null;
  siteId: string | null;
  agreementId: string | null;
  /** Where the stored PDF is, once there is one. */
  pdfPath: string | null;
};

/** Why a report write was refused; anything else is an outage and reads as `unavailable`. */
export type ReportFailure = "forbidden" | "not_found" | "locked" | "invalid" | "unavailable";

export type SaveReportResult = { ok: true; id: string } | { ok: false; reason: ReportFailure };

/** The reports the signed-in person may read. The database filters by role; a technician gets only their own. */
/** The field-report search the tools use: filtered, ordered and paged by the database, which still decides who reads which report. */
export interface TechnicalReportSearch {
  /** `status` is the app's state (draft or finished); archived reports come back only with `includeArchived`, each row saying whether it is. */
  search(filter: { query: string; status?: import("@/domain/technical-reports").ReportStage; includeArchived: boolean }, page: PageRequest): Promise<Page<ReportSummary>>;
}

export interface TechnicalReportReader {
  /** The modules switched on for the caller's organization. */
  modules(): Promise<string[]>;
  list(): Promise<ReportSummary[]>;
  get(id: string): Promise<ReportRecord | null>;
}

/** Writes a whole draft in one atomic call. `id` null creates. */
export interface TechnicalReportWriter {
  save(id: string | null, draft: import("@/domain/technical-reports").ReportDraft & { authorName: string; customerId?: string | null; siteId?: string | null; agreementId?: string | null }): Promise<SaveReportResult>;
}

/**
 * Deletes a draft for good, or archives and restores a finished report (SP-19). `not_set_up` means the archive table is not in the
 * database yet (migration 20261217100000 not applied).
 */
export type ShelfResult = { ok: true } | { ok: false; reason: ReportFailure | "not_set_up" };
export interface TechnicalReportShelf {
  deleteDraft(id: string): Promise<ShelfResult>;
  archive(id: string): Promise<ShelfResult>;
  restore(id: string): Promise<ShelfResult>;
  isArchived(id: string): Promise<boolean>;
}

/** Why a send or a correction was refused. `not_ready` carries the database's hint so the screen can say what is missing. */
export type SendReportResult =
  | { ok: true; status: import("@/domain/technical-reports").ReportStatus }
  | { ok: false; reason: ReportFailure | "not_ready"; hint: string | null };

export type VersionReportResult = { ok: true; id: string } | { ok: false; reason: ReportFailure | "already_draft" | "not_latest" };

/** Moves a draft out of draft, or copies a sent report into a correction. The database is the only path for both. */
export interface TechnicalReportLifecycle {
  send(id: string, mode: import("@/domain/technical-reports").SignoffMode, signoffName: string | null, signoffRole: string | null): Promise<SendReportResult>;
  createVersion(id: string, authorName: string): Promise<VersionReportResult>;
  /** Stores the hash of a confirmation token for a report awaiting confirmation; returns when it expires, or null when refused. */
  createLink(id: string, tokenHash: string): Promise<{ expiresAt: Date } | null>;
  /** Writes an `exported` event to the audit trail; false when refused (a draft, or no access). */
  logExport(id: string): Promise<boolean>;
  /** Writes an `emailed` event once the office's email to the client was accepted, which also queues the `report.emailed` webhook. False when refused. */
  logEmailed(id: string): Promise<boolean>;
}

/** One accepted contract a report can start from. No prices. */
export type ContractOption = { agreementId: string; number: string | null; customerName: string; siteName: string | null; siteAddress: string | null };

/** The contracts a report-writer may search, through functions that return no money. */
export interface TechnicalReportContracts {
  options(query: string): Promise<ContractOption[]>;
  prefill(agreementId: string): Promise<import("@/domain/technical-reports").ContractPrefill | null>;
}

/** What the client's confirmation page shows for a link. Nothing private: no ids, no emails. */
export type ConfirmView =
  | { state: "invalid" }
  | { state: "expired" }
  | { state: "used"; report: string }
  | {
      state: "ok";
      company: string;
      report: string;
      version: number;
      kind: import("@/domain/technical-reports").ReportKind;
      workDate: string;
      clientName: string;
      siteAddress: string | null;
      summary: string;
      description: string;
      recommendedWork: string[];
      technician: string;
      expiresAt: string;
      units: { tag: string | null; type: string; model: string | null; serial: string | null; items: { description: string; result: import("@/domain/technical-reports").ChecklistResult | null; note: string | null }[] }[];
    };

export type ConfirmOutcome = "ok" | "invalid" | "expired" | "used" | "name_missing" | "unavailable";

/** The two things an anonymous client may do with a link. The token is hashed before it gets here. */
export interface ReportConfirmation {
  view(tokenHash: string): Promise<ConfirmView | null>;
  confirm(tokenHash: string, name: string, role: string | null): Promise<ConfirmOutcome>;
}

/** Rewrites a technician's rough notes as clear text. It proposes; the technician decides. */
export type TidyResult = { ok: true; text: string } | { ok: false; code: "unavailable" };
export interface DescriptionTidier {
  tidy(notes: string): Promise<TidyResult>;
}

/** One recorded dictation, as the phone's recorder made it. */
export type DictationAudio = { bytes: Uint8Array; mime: string };
export type TranscribeResult = { ok: true; text: string } | { ok: false; code: "unavailable" | "no_speech" };

/** Turns a spoken note into text. The text is a draft for the technician to correct; the audio is not kept. */
export interface Transcriber {
  transcribe(audio: DictationAudio): Promise<TranscribeResult>;
}

/** One stored report photo. `url` is a short-lived signed link, or null when none could be made. */
export type ReportPhoto = { id: string; unitId: string; position: number; caption: string; contentType: string; bytes: number; url: string | null };
export type PhotoFailure = ReportFailure | "too_many";
export type AddPhotoResult = { ok: true; photo: ReportPhoto } | { ok: false; reason: PhotoFailure };

/** The photos of a report. Files are in a private bucket; the database decides who may read, add or remove them. */
export interface TechnicalReportPhotos {
  list(reportId: string): Promise<ReportPhoto[]>;
  /** The same photos with their pictures; an unreadable one is left out. */
  load(reportId: string): Promise<ReportPhotoData[]>;
  add(input: { reportId: string; unitId: string; photoId: string; caption: string; contentType: string; bytes: Uint8Array }): Promise<AddPhotoResult>;
  remove(photoId: string): Promise<{ ok: true } | { ok: false; reason: ReportFailure }>;
}

/** A report photo with its picture, for drawing into a document. */
export type ReportPhotoData = ReportPhoto & { data: Uint8Array };

/** What the PDF is drawn from: the company letterhead, the report as sent, and its photos. */
export type ReportPdfDocument = {
  tenant: { name: string; address: string | null; phone: string | null; accent: string; logo?: TenantLogo };
  report: ReportRecord;
  photos: ReportPhotoData[];
};

export interface ReportPdfRenderer {
  render(document: ReportPdfDocument): Promise<Uint8Array>;
}

/** The stored PDF of a sent report: written once, read back only when its fingerprint still matches. */
export interface TechnicalReportPdfStore {
  read(reportId: string): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; reason: "none" | "mismatch" | "unavailable" }>;
  store(reportId: string, bytes: Uint8Array, sha256: string): Promise<{ ok: true } | { ok: false; reason: ReportFailure | "exists" }>;
}

/** A sent report that is older than the company's retention period and still holds a site contact's personal data. */
export type DueReport = { id: string; number: number; version: number; clientName: string; sentAt: string };
export type RedactResult = { ok: true } | { ok: false; reason: ReportFailure | "already" | "reason" };

/** Retention: which sent reports are past their period, and removing a contact's personal data from one. Owners and admins only; the database decides. */
export interface TechnicalReportRetention {
  due(): Promise<DueReport[]>;
  /** The company's retention period in years; the default when it never set one. */
  years(orgId: string): Promise<number>;
  setYears(orgId: string, years: number): Promise<{ ok: true } | { ok: false; reason: ReportFailure }>;
  redact(reportId: string, reason: string): Promise<RedactResult>;
}

export type TidyUse = { ok: true; used: number; limit: number } | { ok: false; reason: "exhausted" | "forbidden" | "unavailable" };

/** The daily allowance for "Tidy my words", per member. Taking a use is one atomic step, so two taps cannot both take the last one. */
export interface TidyAllowance {
  take(limit: number): Promise<TidyUse>;
  /** Gives one use back, for when the AI could not answer. */
  giveBack(): Promise<void>;
}

// ---------------------------------------------------------------------------------------------------------------------
// Report webhook

export type WebhookDeliveryOutcome = "queued" | "delivered" | "failed";

/** One message to a company's address and what became of it. Identifiers and numbers only. */
export type WebhookDelivery = {
  id: string;
  reportId: string;
  /** Which event the message was for (SP-28). */
  event: WebhookEvent;
  number: number;
  version: number;
  outcome: WebhookDeliveryOutcome;
  attempts: number;
  httpStatus: number | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
};

export type ReportWebhookState = { url: string | null; deliveries: WebhookDelivery[] };

/** A company's one webhook address, set by an owner or admin. The sealed secret goes in and never comes back out to a member. */
export interface ReportWebhookStore {
  /** The address and the latest deliveries; null when the caller may not see them. */
  state(): Promise<ReportWebhookState | null>;
  save(url: string, sealedSecret: string): Promise<{ ok: true } | { ok: false; reason: ReportFailure }>;
  clear(): Promise<{ ok: true } | { ok: false; reason: ReportFailure }>;
}

export type WebhookSendResult = { ok: true; status: number } | { ok: false; status: number | null; error: string };

/** Sends one signed message to an address, refusing private networks. */
export interface WebhookSender {
  post(input: { url: string; headers: Record<string, string>; body: string }): Promise<WebhookSendResult>;
}

export type WebhookClaim =
  | { state: "send"; deliveryId: string; url: string; secretSealed: string; attempt: number; event: WebhookEvent; occurredAt: string; report: WebhookReport }
  | { state: "done"; outcome: WebhookDeliveryOutcome }
  | { state: "removed" };

export type WebhookResult = { ok: boolean; httpStatus: number | null; error: string | null };

/** The signed calls n8n makes for a delivery; the database checks the signature. */
export interface ReportWebhookCallbacks {
  claim(callback: SignedCallback): Promise<{ ok: true; claim: WebhookClaim } | { ok: false; code: CallbackFailure }>;
  complete(callback: SignedCallback, result: WebhookResult): Promise<{ ok: true; outcome: WebhookDeliveryOutcome; attempts: number } | { ok: false; code: CallbackFailure }>;
}

/** A short-lived pass for the phone to open a live speech connection. The company's own key never leaves the server. */
export type AssistantTokenResult = { ok: true; token: string; expiresInSeconds: number; maxSessionSeconds: number } | { ok: false; code: "unavailable" };
export interface AssistantTokenIssuer {
  issue(maxSessionSeconds: number): Promise<AssistantTokenResult>;
}

/** The assistant's spoken voice: text in, audio out. The audio is played once and not kept. */
export type SpeechResult = { ok: true; audio: Uint8Array; mime: string } | { ok: false; code: "unavailable" };
export interface SpeechSynthesizer {
  speak(text: string): Promise<SpeechResult>;
}

/** The live assistant's brain: reads the conversation and the draft so far, answers in words and proposes changes to the draft. */
export type AssistantBrainInput = { draft: import("@/domain/technical-reports/assistant").AssistantDraft; turns: import("@/domain/technical-reports/assistant").AssistantTurn[]; missing: string[] };
export type AssistantBrainResult = { ok: true; answer: unknown } | { ok: false; code: "unavailable" };
export interface AssistantBrain {
  respond(input: AssistantBrainInput): Promise<AssistantBrainResult>;
}

/** Turns a whole conversation with the assistant into the report's own words: summary, description, recommended work, work needed. */
export type ConversationWriterInput = { draft: import("@/domain/technical-reports/assistant").AssistantDraft; turns: import("@/domain/technical-reports/assistant").AssistantTurn[] };
export interface ConversationWriter {
  writeUp(input: ConversationWriterInput): Promise<AssistantBrainResult>;
}

export type NameplatePhoto = { mime: "image/jpeg" | "image/png" | "image/webp"; base64: string };
export type NameplateReadResult = { ok: true; answer: unknown } | { ok: false; code: "unavailable" };
/** Reads a make, model and serial off one photo of a nameplate. It proposes; the technician confirms. */
export interface NameplateReader {
  read(photo: NameplatePhoto): Promise<NameplateReadResult>;
}

export type AssistantTime = { ok: true; granted: number; remaining: number } | { ok: false; reason: "exhausted" | "forbidden" | "unavailable" };

/** The daily live assistant time per member. Taking time is one locked step, so two phones cannot both take the last minutes. */
export interface AssistantAllowance {
  /** Reserves up to `grant` seconds, never more than what is left of `limit` today. */
  take(limit: number, grant: number): Promise<AssistantTime>;
  /** Gives back the part of a session that was not used. */
  giveBack(seconds: number): Promise<void>;
}
