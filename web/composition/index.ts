import "server-only";
import { supabaseTechnicalReportShelf } from "@/infrastructure/supabase/technical-report-shelf";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportRecord, ToolAudit } from "@/application/ports";
import { authCookieOptions } from "@/infrastructure/supabase/cookie-domain";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { after, connection } from "next/server";
import type { BillingGateway, CheckoutStarter, EmailMessage, EmailSendResult, WorkspaceEmailCheck } from "@/application/ports";
import type { OrgSettingsValue } from "@/domain/org-settings";
import type { SetupProfileValue } from "@/domain/org-settings/setup";
import {
  makeDecidePortal,
  makeDuplicateAgreementTemplate,
  makeGetContractWording,
  makeInviteMember,
  makeEnsureStarterTemplates,
  makeListAgreementTemplates,
  makeSaveContractWording,
  makeContractDocuments,
  makeExtractImport,
  makeSuggestImportTypes,
  makeGenerateServiceLines,
  makeAskAssistant,
  makeRunAiTool,
  type ToolCaller,
  makeAskSiteAgent,
  makeReviewAgreement,
  makeApplyServiceLines,
  makeSetSiteTypeCount,
  makeSetAgreementContact,
  makeImportProgress,
  makeNotify,
  makeReadImport,
  makeReceiveSignatureEvent,
  makeReceiveStripeEvent,
  makeRecordPortalView,
  makeReissueLink,
  makeRequestSignInLink,
  makeVerifySignInCode,
  makeSendAgreement,
  makeSendForSignature,
  makeStartTrial,
  makeBilling,
  makeBillingEntry,
  makeTransitionAgreement,
  makeTransitionContract,
  makeViewPortal,
  makeViewSigning,
  type NotifyResult,
} from "@/application/use-cases";
import { systemClock } from "@/infrastructure/clock";
import { stripeCheckoutStarter } from "@/infrastructure/stripe/checkout";
import { stripeBillingGateway } from "@/infrastructure/stripe/billing-gateway";
import { supabaseImportAllowance } from "@/infrastructure/supabase/import-allowance";
import { supabaseOrgBilling } from "@/infrastructure/supabase/org-billing";
import { supabaseOrgUsage } from "@/infrastructure/supabase/org-usage";
import { supabaseReportReader } from "@/infrastructure/supabase/reports";
import { supabaseOrgPlanRecorder } from "@/infrastructure/supabase/org-plan";
import { claudeAssetExtractor } from "@/infrastructure/claude";
import { claudeCatalogDrafter } from "@/infrastructure/claude/catalog-drafter";
import { claudeContractSplitter } from "@/infrastructure/claude/contract-splitter";
import { claudeDescriptionTidier } from "@/infrastructure/claude/description-tidier";
import { supabaseTechnicalReportPdfs, sha256Hex } from "@/infrastructure/supabase/technical-report-pdfs";
import { reactPdfTechnicalReportRenderer } from "@/infrastructure/documents/technical-report-pdf";
import { makeReportPdf, makeReportPreview } from "@/application/use-cases/report-pdf";
import { NEUTRAL_ACCENT } from "@/domain/agreement/document";
import { formatReportNumber } from "@/domain/technical-reports";
import { supabaseReportWebhookCallbacks, supabaseReportWebhookStore } from "@/infrastructure/supabase/report-webhooks";
import { makeWebhookSender } from "@/infrastructure/webhooks/sender";
import { newWebhookSecret, webhookHeaders } from "@/infrastructure/webhooks/signing";
import { makeConfigureReportWebhook, makeDeliverReportWebhook, type DeliverResult } from "@/application/use-cases/report-webhook";
import { supabaseTidyAllowance } from "@/infrastructure/supabase/technical-report-tidy-allowance";
import { supabaseTechnicalReportRetention } from "@/infrastructure/supabase/technical-report-retention";
import { supabaseTechnicalReportPhotos } from "@/infrastructure/supabase/technical-report-photos";
import { assemblyAiTranscriber } from "@/infrastructure/assemblyai/transcriber";
import { assemblyAiTokenIssuer } from "@/infrastructure/assemblyai/streaming-token";
import { assemblyAiSpeech } from "@/infrastructure/assemblyai/speech";
import { claudeFieldAssistant } from "@/infrastructure/claude/field-assistant";
import { claudeConversationWriter } from "@/infrastructure/claude/conversation-writer";
import { claudeNameplateReader } from "@/infrastructure/claude/nameplate-reader";
import { supabaseAssistantAllowance } from "@/infrastructure/supabase/assistant-allowance";
import { makeAssistantTurn, makeEndAssistant, makeReadNameplate, makeSpeakAssistant, makeStartAssistant, makeWriteUpConversation } from "@/application/use-cases/field-assistant";
import { claudeTypeSuggester } from "@/infrastructure/claude/type-suggester";
import { supabaseEquipmentTypeCreator } from "@/infrastructure/supabase/equipment-types";
import { makeResolveEquipmentTypes } from "@/application/use-cases/resolve-equipment-types";
import { makeFixImportRows } from "@/application/use-cases/fix-import-rows";
import { claudeAgreementReviewer } from "@/infrastructure/claude/agreement-reviewer";
import { claudeAssistantChat } from "@/infrastructure/claude/assistant";
import { createTokenCache } from "@/infrastructure/cache/token-cache";
import { createRateLimiter } from "@/infrastructure/rate-limit/limiter";
import { handleMcpMessage } from "@/infrastructure/mcp/protocol";
import { claudeSiteAgent } from "@/infrastructure/claude/site-agent";
import { siteKnowledge } from "@/components/site/agent/knowledge";
import { supabaseAssistantUsage } from "@/infrastructure/supabase/assistant-usage";
import { supabaseOAuthConsent } from "@/infrastructure/supabase/oauth-consent";
import { readMemberPlan } from "@/infrastructure/supabase/member-plan";
import { deferredToolAudit, supabaseToolAudit } from "@/infrastructure/supabase/tool-audit";
import { today as businessDay } from "@/lib/business-day";
import { makeImportContractWording } from "@/application/use-cases/import-contract-wording";
import { supabaseCatalogWriter } from "@/infrastructure/supabase/catalog-writer";
import { makeAcceptCatalogDraft, makeDraftCatalog } from "@/application/use-cases/draft-catalog";
import { docusealSignatureProvider } from "@/infrastructure/docuseal";
import { docusealSignedDocuments } from "@/infrastructure/docuseal/signed-documents";
import { reactPdfRenderers } from "@/infrastructure/documents";
import { importParser } from "@/infrastructure/import-parsers";
import { makePortalTokens } from "@/infrastructure/portal-tokens";
import { resendEmailSender } from "@/infrastructure/email";
import { supabaseAutomationCallbacks } from "@/infrastructure/supabase/automation";
import type { Database } from "@/infrastructure/supabase/database.types";
import { supabaseAgreementRepository, supabaseContractRepository } from "@/infrastructure/supabase";
import {
  supabaseAgreementReader,
  supabaseAgreementStore,
  supabaseAgreementTermStore,
  supabaseVersionNoteStore,
  supabaseServiceLineStore,
} from "@/infrastructure/supabase/agreements";
import { supabaseAuthGateway, supabaseMemberDirectory } from "@/infrastructure/supabase/auth";
import { supabaseContractReader, supabaseContractStore } from "@/infrastructure/supabase/contracts";
import { supabaseAgreementTemplateReader, supabaseAgreementTemplateStore } from "@/infrastructure/supabase/templates";
import { supabaseContractWordingReader, supabaseContractWordingStore } from "@/infrastructure/supabase/contract-wording";
import { supabaseSignatureWebhooks } from "@/infrastructure/supabase/signature-webhook";
import { supabaseStripeEvents } from "@/infrastructure/supabase/stripe-events";
import { supabaseSignedCopyReader } from "@/infrastructure/supabase/signed-copy";
import { supabaseImportReviewReader, supabaseImportRowStore } from "@/infrastructure/supabase/import-review";
import { supabaseTaskLibraryReader, supabaseTaskLibraryStore } from "@/infrastructure/supabase/task-library";
import { supabaseAgreementSearch, supabaseCustomerSearch, supabaseTechnicalReportSearch } from "@/infrastructure/supabase/search";
import { supabaseReportConfirmation, supabaseTechnicalReportContracts, supabaseTechnicalReportLifecycle, supabaseTechnicalReportReader, supabaseTechnicalReportWriter } from "@/infrastructure/supabase/technical-reports";
import { supabaseInvitationAcceptor, supabaseInvitationLinkSender, supabaseMemberAdmin, supabaseMemberRoster } from "@/infrastructure/supabase/members";
import { supabaseImportHistory, supabaseImportJobReader, supabaseImportJobStore } from "@/infrastructure/supabase/imports";
import {
  supabaseAgreementSender,
  supabasePortalDecider,
  supabasePortalLinkStore,
  supabasePortalReader,
  supabasePortalViewRecorder,
} from "@/infrastructure/supabase/portal";
import {
  supabaseAgreementLister,
  supabaseAssetTypeCatalog,
  supabaseCustomerDirectory,
  supabasePipelineReader,
  supabaseRecordSearch,
  supabaseSiteDirectory,
  supabaseSiteLister,
  supabaseSiteRegister,
} from "@/infrastructure/supabase/readers";
import { supabaseAssetStore, supabaseContactStore, supabaseCustomerStore, supabaseSiteStore } from "@/infrastructure/supabase/records";
import { supabaseSignatureStore, supabaseSigningReader, supabaseSigningSecrets } from "@/infrastructure/supabase/signing";
import { itemWordsReader } from "@/application/use-cases/item-words";
import { supabaseOrgSettingsStore } from "@/infrastructure/supabase/settings";
import { supabaseAgreementScopeStore } from "@/infrastructure/supabase/agreement-scope";
import { makeTenantLogo } from "@/application/use-cases/tenant-logo";
import { supabaseOrgLogo } from "@/infrastructure/supabase/org-logo";
import { supabaseTemplateImages } from "@/infrastructure/supabase/template-images";
import { supabaseOrgSetup } from "@/infrastructure/supabase/setup";
import { supabaseMemberWorkspace, supabaseWorkspaceStatus } from "@/infrastructure/supabase/workspace-state";
import { supabaseWorkspaceEmailCheck } from "@/infrastructure/supabase/workspace-email";

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/**
 * Wires the use cases for one request. Build it per request: the Supabase client carries the
 * signed-in user's cookies, so RLS sees that user.
 */
export async function getContainer() {
  // Literal process.env reads, so Next inlines the NEXT_PUBLIC_ values.
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  // Request time only: the Supabase client reads the clock (token expiry), which a prerender or a runtime
  // prefetch must not do (blocking-prerender-current-time).
  await connection();
  const cookieStore = await cookies();

  const supabase = createServerClient<Database>(url, key, {
    ...authCookieOptions(),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, which cannot set cookies; the proxy refreshes the session.
        }
      },
    },
  });

  const auth = supabaseAuthGateway(supabase);
  // Inviting must not touch the inviter's session: this client keeps no cookies and no token (members-page Flow hop 4).
  const invitationSender = supabaseInvitationLinkSender(createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
  const memberAdmin = supabaseMemberAdmin(supabase);
  const memberRoster = supabaseMemberRoster(supabase);
  const members = supabaseMemberDirectory(supabase);
  const pipeline = supabasePipelineReader(supabase, systemClock);
  const customers = supabaseCustomerDirectory(supabase);
  const agreementLister = supabaseAgreementLister(supabase);
  const siteLister = supabaseSiteLister(supabase);
  const siteDirectory = supabaseSiteDirectory(supabase);
  const sites = supabaseSiteRegister(supabase);
  const settings = supabaseOrgSettingsStore(supabase);
  const setup = supabaseOrgSetup(supabase);
  // The org's logo: the stored path, a signed upload, and the bytes a document draws (tenant-logo). The bucket is public, so reading needs no session.
  const logo = supabaseOrgLogo(supabase, { baseUrl: url });
  const tenantLogo = makeTenantLogo(logo);
  // Pictures on designed template pages (rich-templates): signed uploads for the member's org, and the bytes every PDF draws.
  const templateImages = supabaseTemplateImages(supabase, { baseUrl: url });
  const renderers = reactPdfRenderers(templateImages.load);
  // The billing page needs both values (billing-page AC 8); `STRIPE_SECRET_KEY` is read only in this file. Without them the page
  // says billing is not available and every action answers `not_configured` with no request. The publishable key is safe for the
  // browser: it is read here at request time and handed to the card field as a prop, so no rebuild is needed per environment.
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const stripeBase = process.env.APP_BASE_URL;
  const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY || null;
  const orgBilling = supabaseOrgBilling(supabase);
  const notConfigured = { ok: false, code: "not_configured" } as const;
  const billingGateway: BillingGateway =
    stripeKey && stripeBase
      ? stripeBillingGateway({ secretKey: stripeKey, appBaseUrl: stripeBase })
      : {
          overview: async () => notConfigured,
          startCardUpdate: async () => notConfigured,
          finishCardUpdate: async () => notConfigured,
          cancel: async () => notConfigured,
          resume: async () => notConfigured,
          changePlan: async () => notConfigured,
          startRenewal: async () => notConfigured,
        };
  const billing = makeBilling(orgBilling, billingGateway, supabaseOrgPlanRecorder(supabase), supabaseOrgUsage(supabase));
  const customerStore = supabaseCustomerStore(supabase);
  const contactStore = supabaseContactStore(supabase);
  const siteStore = supabaseSiteStore(supabase);
  const assetStore = supabaseAssetStore(supabase);
  const importJobs = supabaseImportJobStore(supabase, systemClock);
  const importRows = supabaseImportRowStore(supabase);
  const equipmentTypes = makeResolveEquipmentTypes({ catalog: supabaseAssetTypeCatalog(supabase), suggester: claudeTypeSuggester({ apiKey: process.env.ANTHROPIC_API_KEY }), creator: supabaseEquipmentTypeCreator(supabase) });
  const agreementRepository = supabaseAgreementRepository(supabase);
  const portalReader = supabasePortalReader(supabase);
  // Sealing needs PORTAL_LINK_KEY: without it a send or a new link throws and answers unavailable (outbox-dispatch door 5).
  const portalTokens = makePortalTokens(process.env.PORTAL_LINK_KEY);
  // The signing links and the provider's embed links are sealed with their own key, so a leak of one key opens one family
  // of links (signature-provider door 4). Without it a send answers unavailable before anything is begun.
  const signingTokens = makePortalTokens(process.env.SIGNING_LINK_KEY);

  return {
    requestSignInLink: makeRequestSignInLink(auth),
    verifyEmailLink: auth.verifyEmailLink,
    verifySignInCode: makeVerifySignInCode(auth),
    signOut: auth.signOut,
    currentMember: members.currentMember,
    // Consent for an AI client that asks to use the MCP endpoint as this member (Supabase Auth's OAuth server).
    oauthConsent: supabaseOAuthConsent(supabase),
    // What a signed-in person with no membership is told about their own paid checkout (workspace-pending-state door 3).
    workspaceState: supabaseMemberWorkspace(supabase).mine,
    transitionAgreement: makeTransitionAgreement(agreementRepository),
    transitionContract: makeTransitionContract(supabaseContractRepository(supabase)),
    pipelineBoard: pipeline.board,
    pipelineExpiring: pipeline.expiring,
    listAgreements: agreementLister.list,
    listActiveSites: siteLister.listActive,
    listSites: siteDirectory.list,
    searchRecords: supabaseRecordSearch(supabase).search,
    // The tenant reports (reporting door 3): one reader for the page and the CSV export, read under the member's own role.
    reports: supabaseReportReader(supabase),
    listCustomers: customers.list,
    customerDetail: customers.detail,
    siteRegister: sites.get,
    getOrgSettings: settings.get,
    logo,
    tenantLogo,
    getItemWords: itemWordsReader(settings.get),
    billingLink: makeBillingEntry(orgBilling),
    loadBilling: billing.load,
    loadBillingUsage: billing.usage,
    startCardUpdate: billing.startCardUpdate,
    finishCardUpdate: billing.finishCardUpdate,
    renewSubscription: billing.renew,
    cancelSubscription: billing.cancel,
    resumeSubscription: billing.resume,
    changePlan: billing.changePlan,
    stripePublishableKey,
    setupPending: setup.isPending,
    setupCatalog: setup.catalog,
    // The "Other" trade's catalog draft (other-trade-draft): the Claude call and the one atomic write, both behind the setup screen.
    draftCatalog: makeDraftCatalog(async () => (await setup.catalog()).length, importParser, claudeCatalogDrafter({ apiKey: process.env.ANTHROPIC_API_KEY })),
    // Reading an uploaded contract into the wording editor (contract-import): one Claude call, nothing stored.
    importContractWording: makeImportContractWording(importParser, claudeContractSplitter({ apiKey: process.env.ANTHROPIC_API_KEY })),
    acceptCatalogDraft: makeAcceptCatalogDraft(supabaseCatalogWriter(supabase)),
    saveSetupProfile: (orgId: string, value: SetupProfileValue) => setup.saveProfile(orgId, value, systemClock.now()),
    skipSetup: (orgId: string) => setup.skip(orgId, systemClock.now()),
    saveOrgSettings: (orgId: string, value: OrgSettingsValue) => settings.save(orgId, value, systemClock.now()),
    contactForEdit: customers.contact,
    assetForEdit: sites.asset,
    listAssetTypes: supabaseAssetTypeCatalog(supabase).list,
    listTaskLibrary: supabaseTaskLibraryReader(supabase).list,
    saveTaskLibraryType: supabaseTaskLibraryStore(supabase).save,
    createLibraryType: supabaseTaskLibraryStore(supabase).createType,
    renameLibraryType: supabaseTaskLibraryStore(supabase).renameType,
    removeLibraryType: supabaseTaskLibraryStore(supabase).removeType,
    resetLibraryType: supabaseTaskLibraryStore(supabase).resetType,
    reportModules: supabaseTechnicalReportReader(supabase).modules,
    listReports: supabaseTechnicalReportReader(supabase).list,
    getReport: supabaseTechnicalReportReader(supabase).get,
    saveReport: supabaseTechnicalReportWriter(supabase).save,
    // The report webhook (owner and admin). Its secret is sealed with its own key, so a leak of another key opens nothing here.
    reportWebhookState: supabaseReportWebhookStore(supabase).state,
    clearReportWebhook: supabaseReportWebhookStore(supabase).clear,
    configureReportWebhook: makeConfigureReportWebhook({
      store: supabaseReportWebhookStore(supabase),
      sender: makeWebhookSender(),
      tokens: makePortalTokens(process.env.REPORT_WEBHOOK_KEY),
      signing: reportWebhookSigning,
    }),
    takeTidyUse: supabaseTidyAllowance(supabase).take,
    giveBackTidyUse: supabaseTidyAllowance(supabase).giveBack,
    tidyReportDescription: claudeDescriptionTidier({ apiKey: process.env.ANTHROPIC_API_KEY }).tidy,
    ...((pdfDeps) => {
      const reportPdf = makeReportPdf(pdfDeps);
      return { reportPdf, reportPreview: makeReportPreview({ ...pdfDeps, reportPdf }) };
    })({
      getReport: supabaseTechnicalReportReader(supabase).get,
      photos: supabaseTechnicalReportPhotos(supabase),
      store: supabaseTechnicalReportPdfs(supabase),
      renderer: reactPdfTechnicalReportRenderer,
      tenant: async () => {
        const member = await members.currentMember();
        if (member.status !== "member") throw new Error("not a member");
        const [value, logoFile] = await Promise.all([settings.get(member.orgId), tenantLogo(member.orgId)]);
        return { name: value?.legalName || member.orgName, address: value?.address ?? null, phone: value?.phone ?? null, accent: value?.accentColor ?? NEUTRAL_ACCENT, ...(logoFile ? { logo: logoFile } : {}) };
      },
      sha256: sha256Hex,
      nameOf: (report: ReportRecord) => formatReportNumber(report.number),
    }),
    reportsDue: supabaseTechnicalReportRetention(supabase).due,
    redactReport: supabaseTechnicalReportRetention(supabase).redact,
    reportRetentionYears: supabaseTechnicalReportRetention(supabase).years,
    setReportRetentionYears: supabaseTechnicalReportRetention(supabase).setYears,
    listReportPhotos: supabaseTechnicalReportPhotos(supabase).list,
    addReportPhoto: supabaseTechnicalReportPhotos(supabase).add,
    removeReportPhoto: supabaseTechnicalReportPhotos(supabase).remove,
    startAssistant: makeStartAssistant({ tokens: assemblyAiTokenIssuer({ apiKey: process.env.ASSEMBLYAI_API_KEY }), allowance: supabaseAssistantAllowance(supabase) }),
    endAssistant: makeEndAssistant({ allowance: supabaseAssistantAllowance(supabase) }),
    assistantTurn: makeAssistantTurn({ brain: claudeFieldAssistant({ apiKey: process.env.ANTHROPIC_API_KEY }) }),
    writeUpConversation: makeWriteUpConversation({ writer: claudeConversationWriter({ apiKey: process.env.ANTHROPIC_API_KEY }) }),
    readNameplate: makeReadNameplate({ reader: claudeNameplateReader({ apiKey: process.env.ANTHROPIC_API_KEY }) }),
    speakAssistant: makeSpeakAssistant({ voice: assemblyAiSpeech({ apiKey: process.env.ASSEMBLYAI_API_KEY, voice: process.env.ASSEMBLYAI_VOICE }) }),
    transcribeDictation: assemblyAiTranscriber({ apiKey: process.env.ASSEMBLYAI_API_KEY, speechModel: process.env.ASSEMBLYAI_SPEECH_MODEL }).transcribe,
    reportContractOptions: supabaseTechnicalReportContracts(supabase).options,
    reportContractPrefill: supabaseTechnicalReportContracts(supabase).prefill,
    sendReport: supabaseTechnicalReportLifecycle(supabase).send,
    deleteDraftReport: supabaseTechnicalReportShelf(supabase).deleteDraft,
    archiveReport: supabaseTechnicalReportShelf(supabase).archive,
    restoreReport: supabaseTechnicalReportShelf(supabase).restore,
    isReportArchived: supabaseTechnicalReportShelf(supabase).isArchived,
    createReportVersion: supabaseTechnicalReportLifecycle(supabase).createVersion,
    logReportExport: supabaseTechnicalReportLifecycle(supabase).logExport,
    logReportEmailed: supabaseTechnicalReportLifecycle(supabase).logEmailed,
    createReportLink: supabaseTechnicalReportLifecycle(supabase).createLink,
    listMembers: memberRoster.members,
    listInvitations: memberRoster.invitations,
    inviteMember: makeInviteMember(memberAdmin, invitationSender),
    revokeInvitation: memberAdmin.revoke,
    setMemberRole: memberAdmin.setRole,
    removeMember: memberAdmin.remove,
    acceptInvitations: supabaseInvitationAcceptor(supabase).acceptInvitations,
    createCustomer: customerStore.create,
    updateCustomer: customerStore.update,
    createContact: contactStore.create,
    updateContact: contactStore.update,
    deleteContact: contactStore.delete,
    createSite: siteStore.create,
    updateSite: siteStore.update,
    createAsset: assetStore.create,
    updateAsset: assetStore.update,
    setCustomerActive: customerStore.setActive,
    setSiteActive: siteStore.setActive,
    setAssetActive: assetStore.setActive,
    listImportJobs: supabaseImportJobReader(supabase).forSite,
    listImportHistory: supabaseImportHistory(supabase).list,
    startImport: importJobs.start,
    confirmImportUpload: importJobs.confirmUploaded,
    discardImport: importJobs.discard,
    // The same member-scoped store: the file is downloaded under RLS, never with a service-role key.
    readImport: makeReadImport(importJobs, importParser),
    importProgress: makeImportProgress(importJobs),
    suggestImportTypes: makeSuggestImportTypes(supabaseAssetTypeCatalog(supabase), claudeTypeSuggester({ apiKey: process.env.ANTHROPIC_API_KEY })),
    /** Sends one email through the configured provider; `unavailable` (nothing sent) when email is not set up here. */
    sendEmail: async (message: EmailMessage): Promise<EmailSendResult> => {
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.EMAIL_FROM;
      if (!apiKey || !from) return { ok: false, code: "unavailable" };
      return resendEmailSender({ apiKey, from }).send(message);
    },
    extractImport: makeExtractImport(importJobs, importParser, claudeAssetExtractor({ apiKey: process.env.ANTHROPIC_API_KEY }), supabaseAssetTypeCatalog(supabase), supabaseImportAllowance(supabase)),
    reviewImport: supabaseImportReviewReader(supabase).forJob,
    /** Gives every equipment wording a type of the org's, making a new type when none fits (shared with the equipment tools). */
    resolveEquipmentTypes: equipmentTypes,
    fixImportRows: makeFixImportRows({
      review: supabaseImportReviewReader(supabase),
      rows: importRows,
      resolveTypes: equipmentTypes,
      siteAssets: async (siteId) => {
        const [site, catalog] = await Promise.all([sites.get(siteId), supabaseAssetTypeCatalog(supabase).list()]);
        const idOf = new Map(catalog.map((type) => [type.code, type.id]));
        return (site?.assets ?? []).flatMap((asset) => {
          const assetTypeId = idOf.get(asset.typeCode);
          return assetTypeId ? [{ assetTypeId, unitNo: asset.unitNo, typeModel: asset.typeModel, location: asset.location }] : [];
        });
      },
    }),
    updateImportRow: importRows.update,
    skipImportRow: importRows.setSkipped,
    mapImportType: importRows.mapType,
    commitImport: importJobs.commit,
    // Agreements and their lines are read and written as the member, from the same client (AC 29).
    agreementReader: supabaseAgreementReader(supabase),
    agreementStore: supabaseAgreementStore(supabase),
    // What a draft's scope leaves out, and the exclusion writer (p0-launch-fixes): both run as the member.
    agreementScope: supabaseAgreementScopeStore(supabase),
    // The site contact's email, which a send writes to (the database checks the member's org and role).
    agreementRecipient: {
      async get(agreementId: string): Promise<string | null> {
        const { data, error } = await supabase.rpc("agreement_recipient", { p_agreement_id: agreementId });
        if (error) throw new Error(`agreement_recipient failed: ${error.code}`);
        return data;
      },
      async set(agreementId: string, email: string): Promise<boolean> {
        const { data, error } = await supabase.rpc("set_agreement_recipient", { p_agreement_id: agreementId, p_email: email });
        if (error) throw new Error(`set_agreement_recipient failed: ${error.code}`);
        return data === true;
      },
    },
    // Agreement templates are read and written as the member: the definer functions check owner or admin themselves.
    listAgreementTemplates: makeListAgreementTemplates(supabaseAgreementTemplateReader(supabase)),
    ensureStarterTemplates: makeEnsureStarterTemplates(supabaseAgreementTemplateReader(supabase), supabaseAgreementTemplateStore(supabase)),
    // Every template the member can see (the org's own and the system one): the choice a draft can switch to.
    readAgreementTemplates: supabaseAgreementTemplateReader(supabase).list,
    saveAgreementTemplate: supabaseAgreementTemplateStore(supabase).save,
    archiveAgreementTemplate: supabaseAgreementTemplateStore(supabase).archive,
    duplicateAgreementTemplate: makeDuplicateAgreementTemplate(supabaseAgreementTemplateReader(supabase), supabaseAgreementTemplateStore(supabase)),
    // The contract wording is read and saved as the member too: `save_contract_template` checks owner or admin itself.
    getContractWording: makeGetContractWording(supabaseContractWordingReader(supabase)),
    saveContractWording: makeSaveContractWording(supabaseContractWordingStore(supabase)),
    serviceLineStore: supabaseServiceLineStore(supabase),
    generateServiceLines: makeGenerateServiceLines(supabaseAgreementReader(supabase), supabaseServiceLineStore(supabase)),
    askAssistant: makeAskAssistant({
      model: claudeAssistantChat({ apiKey: process.env.ANTHROPIC_API_KEY }),
      // The app's own door: the member's cookie session, every plan, the same tools and audit as MCP. The org is read when a call is audited.
      tools: aiToolRunner(
        supabase,
        "app",
        supabaseToolAudit(supabase, async () => {
          const member = await members.currentMember();
          if (member.status !== "member") throw new Error("not a member");
          return member.orgId;
        }),
        true,
      ),
      usage: supabaseAssistantUsage(supabase),
      plan: () => readMemberPlan(supabase),
      parser: importParser,
      now: () => systemClock.now(),
      today: businessDay,
    }),
    reviewAgreement: makeReviewAgreement(supabaseAgreementReader(supabase), supabaseAssetTypeCatalog(supabase), claudeAgreementReviewer({ apiKey: process.env.ANTHROPIC_API_KEY })),
    applyServiceLines: makeApplyServiceLines(supabaseAgreementReader(supabase), supabaseServiceLineStore(supabase)),
    // The agreement page edits a site's equipment by type (count and location) and who the agreement goes to.
    setSiteTypeCount: makeSetSiteTypeCount({ get: sites.get }, supabaseAssetTypeCatalog(supabase), assetStore),
    setAgreementContact: makeSetAgreementContact({ get: sites.get }, { contact: customers.contact }, contactStore, {
      async get(agreementId: string) {
        const { data, error } = await supabase.rpc("agreement_recipient", { p_agreement_id: agreementId });
        if (error) throw new Error(`agreement_recipient failed: ${error.code}`);
        return data;
      },
      async set(agreementId: string, email: string) {
        const { data, error } = await supabase.rpc("set_agreement_recipient", { p_agreement_id: agreementId, p_email: email });
        if (error) throw new Error(`set_agreement_recipient failed: ${error.code}`);
        return data === true;
      },
    }),
    agreementTermStore: supabaseAgreementTermStore(supabase),
    versionNoteStore: supabaseVersionNoteStore(supabase),
    // Sending and re-linking run as the member too: the token is made here and only its hash reaches the database.
    sendAgreement: makeSendAgreement(agreementRepository, supabaseAgreementSender(supabase), portalTokens),
    reissueLink: makeReissueLink(supabasePortalLinkStore(supabase), portalTokens),
    // The customer side reads and writes through the same cookie client: `anon` for a customer, `authenticated` for a
    // member who opens a link, with identical answers; nothing here asks who the visitor is (customer-portal AC 36).
    viewPortal: makeViewPortal(portalReader, portalTokens),
    decidePortal: makeDecidePortal(portalReader, supabasePortalDecider(supabase), portalTokens),
    recordPortalView: makeRecordPortalView(supabasePortalViewRecorder(supabase), portalTokens),
    documentRenderer: renderers.documentRenderer,
    contractRenderer: renderers.contractRenderer,
    templateImages,
    contractReader: supabaseContractReader(supabase),
    contractStore: supabaseContractStore(supabase),
    // Sending a contract for signature (signature-provider): the member's client claims and stores, the provider gets the PDF.
    sendForSignature: makeSendForSignature({
      // The same stateless readers, built over the same member client.
      documents: makeContractDocuments(supabaseContractReader(supabase), supabaseAgreementReader(supabase), settings.get, tenantLogo),
      store: supabaseSignatureStore(supabase),
      renderer: renderers.contractRenderer,
      provider: docusealSignatureProvider({ apiKey: process.env.DOCUSEAL_API_KEY, apiUrl: process.env.DOCUSEAL_API_URL }),
      tokens: signingTokens,
    }),
    // The stored signed contract and audit log, read as the member (signature-webhook door 6).
    signedCopyReader: supabaseSignedCopyReader(supabase),
    signingSecrets: supabaseSigningSecrets(supabase),
    signingTokens,
    viewSigning: makeViewSigning(supabaseSigningReader(supabase), signingTokens),
    clock: systemClock,
  };
}

export type Container = Awaited<ReturnType<typeof getContainer>>;

/**
 * Wires n8n's signed callback (outbox-dispatch doors 3, 6, 7). No user session: the client is `anon` with the
 * publishable key, and the database verifies the signature itself, so no service-role key and no shared secret here.
 * Without `RESEND_API_KEY` or `EMAIL_FROM` every callback answers unavailable and nothing is claimed.
 */
export async function getAutomationContainer(requestOrigin: string) {
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    return {
      notify: async (): Promise<NotifyResult> => {
        console.error("Automation callback refused: email not configured (RESEND_API_KEY, EMAIL_FROM)");
        return { ok: false, code: "unavailable" };
      },
    };
  }

  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    notify: makeNotify(
      supabaseAutomationCallbacks(supabase),
      resendEmailSender({ apiKey, from }),
      makePortalTokens(process.env.PORTAL_LINK_KEY),
      process.env.APP_BASE_URL || requestOrigin,
      makePortalTokens(process.env.SIGNING_LINK_KEY),
    ),
  };
}

/**
 * The client's confirmation page. No user session: `anon` with the publishable key, and the database decides from the token's
 * hash alone, so nothing here can read a report without a valid link.
 */
export function getReportConfirmationContainer() {
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return supabaseReportConfirmation(createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) as never);
}

export type AutomationContainer = Awaited<ReturnType<typeof getAutomationContainer>>;

const reportWebhookSigning = { nowSeconds: () => Math.floor(Date.now() / 1000), newSecret: newWebhookSecret, headers: webhookHeaders };

/**
 * n8n's signed call for one report webhook delivery. No user session: `anon` with the publishable key, and the database checks
 * the signature. Without `REPORT_WEBHOOK_KEY` the stored secrets cannot be opened, so every call answers unavailable.
 */
export async function getReportWebhookContainer(requestOrigin: string) {
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!process.env.REPORT_WEBHOOK_KEY) {
    return {
      deliver: async (): Promise<DeliverResult> => {
        console.error("Report webhook callback refused: REPORT_WEBHOOK_KEY is not set");
        return { ok: false, code: "unavailable" };
      },
    };
  }
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    deliver: makeDeliverReportWebhook({
      callbacks: supabaseReportWebhookCallbacks(supabase),
      sender: makeWebhookSender(),
      tokens: makePortalTokens(process.env.REPORT_WEBHOOK_KEY),
      signing: reportWebhookSigning,
      apiBase: process.env.APP_BASE_URL || requestOrigin,
    }),
  };
}

/**
 * Wires DocuSeal's signed webhook (signature-webhook doors 1, 4, 5). No user session: the client is `anon` with the
 * publishable key, and the database verifies the signature with its own Vault secret, so no service-role key and no
 * DocuSeal key are read here; the signed files are downloaded from DocuSeal's file host with no credentials. The same client asks
 * Supabase Auth for the owner's sign-in link after a Stripe checkout creates a workspace (workspace-provisioning door 3).
 */
export async function getWebhookContainer() {
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    receive: makeReceiveSignatureEvent(supabaseSignatureWebhooks(supabase), docusealSignedDocuments()),
    receiveStripe: makeReceiveStripeEvent(supabaseStripeEvents(supabase), supabaseInvitationLinkSender(supabase)),
  };
}

export type WebhookContainer = Awaited<ReturnType<typeof getWebhookContainer>>;

/**
 * Wires the success page's workspace status (workspace-pending-state door 2). No user session: the client is `anon` with the
 * publishable key and keeps no cookie, and the database answers from the stored Checkout event by session id.
 */
export async function getWorkspaceStatusContainer() {
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return { workspaceStatus: supabaseWorkspaceStatus(supabase) };
}

export type WorkspaceStatusContainer = Awaited<ReturnType<typeof getWorkspaceStatusContainer>>;

/**
 * Wires the register page's start-trial (pricing-page door 3, billing-checkout door 1). It reads no cookie; with Stripe configured it asks the database (anon) whether the email is taken.
 * With `STRIPE_SECRET_KEY` and `APP_BASE_URL` both set it starts a Stripe Checkout session; with either missing every
 * selection answers `not_configured` and no request is made. `STRIPE_SECRET_KEY` is read only here.
 */
export async function getBillingContainer() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const appBaseUrl = process.env.APP_BASE_URL;
  const checkout: CheckoutStarter =
    secretKey && appBaseUrl ? stripeCheckoutStarter({ secretKey, appBaseUrl }) : { start: async () => ({ ok: false, code: "not_configured" }) };
  // Only a configured Stripe asks the database; with none, every selection is `not_configured` and no client is made. The anon
  // client is built on the first question, so missing Supabase variables are an `unavailable` answer, not a failed page.
  const emailCheck: WorkspaceEmailCheck | undefined =
    secretKey && appBaseUrl
      ? (() => {
          // One anon client, made on the first question, answers both the email and the company name.
          let check: WorkspaceEmailCheck | undefined;
          const made = () => {
            const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
            const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
            return (check ??= supabaseWorkspaceEmailCheck(createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })));
          };
          return { inUse: (email: string) => made().inUse(email), companyInUse: (name: string) => made().companyInUse(name) };
        })()
      : undefined;
  return { startTrial: makeStartTrial(checkout, emailCheck) };
}

export type BillingContainer = Awaited<ReturnType<typeof getBillingContainer>>;

/**
 * Wires the MCP endpoint (MCP door 2). No cookie: the caller sends a Supabase access token (the member's own, issued by Supabase Auth's
 * OAuth server), and the client carries it as `Authorization`, so row-level security sees that member exactly as in the app. There is no
 * service-role key. `null` when the token is not a valid member's, so the endpoint answers 401 and runs nothing.
 */
/**
 * The shared tool layer on one Supabase client (the member's own: a bearer token for MCP and the API, the session cookie for the app's
 * Ask AI), so every door runs the same readers, stores, checks and audit as the member, and row-level security decides.
 */
function aiToolRunner(supabase: SupabaseClient<Database>, source: "mcp" | "api" | "app", audit: ToolAudit, writesEnabled: boolean) {
  const agreementReader = supabaseAgreementReader(supabase);
  return makeRunAiTool({
    agreements: supabaseAgreementSearch(supabase),
    customerSearch: supabaseCustomerSearch(supabase),
    technicalReportSearch: supabaseTechnicalReportSearch(supabase),
    agreementReader,
    agreementStore: supabaseAgreementStore(supabase),
    customerStore: supabaseCustomerStore(supabase),
    contactStore: supabaseContactStore(supabase),
    siteStore: supabaseSiteStore(supabase),
    assetStore: supabaseAssetStore(supabase),
    sites: supabaseSiteRegister(supabase),
    resolveTypes: makeResolveEquipmentTypes({ catalog: supabaseAssetTypeCatalog(supabase), suggester: claudeTypeSuggester({ apiKey: process.env.ANTHROPIC_API_KEY }), creator: supabaseEquipmentTypeCreator(supabase) }),
    customers: supabaseCustomerDirectory(supabase),
    records: supabaseRecordSearch(supabase),
    reports: supabaseReportReader(supabase),
    technicalReports: { ...supabaseTechnicalReportReader(supabase), logExport: supabaseTechnicalReportLifecycle(supabase).logExport },
    generateServiceLines: makeGenerateServiceLines(agreementReader, supabaseServiceLineStore(supabase)),
    audit,
    today: () => businessDay(systemClock.now()),
    writesEnabled,
    source,
  });
}

/**
 * Who holds a bearer token, kept 30 seconds per token in this process (never past the token's exp). A hit skips the claims check and
 * the `whoami()` read. A role, plan or freeze change reaches the API within that window; row-level security still checks every read
 * and write in the database as it happens, so the window only delays the app's own plan and role gates.
 */
const toolCallers = createTokenCache<ToolCaller | null>({ ttlMs: 30_000, maxEntries: 5_000 });

/** Runs a task after the response is sent (Next's `after`); outside a request scope, as soon as possible without being awaited. */
function afterResponse(task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    void task();
  }
}

async function getToolContainer(accessToken: string, source: "mcp" | "api") {
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const caller = await toolCallers(
    accessToken,
    async (): Promise<ToolCaller | null> => {
      const member = await supabaseMemberDirectory(supabase, accessToken).currentMember();
      if (member.status !== "member") return null;
      // `whoami()` answers the plan in the same read; only the older three-read fallback leaves it unread.
      const plan = member.plan !== undefined ? member.plan : await readMemberPlan(supabase);
      return { userId: member.userId, orgId: member.orgId, email: member.email, orgName: member.orgName, role: member.role, canWrite: member.role === "owner" || member.role === "admin" || member.role === "estimator", plan };
    },
    (answer) => answer !== null,
  );
  if (!caller) return null;
  const audit = deferredToolAudit(supabaseToolAudit(supabase, caller.orgId), afterResponse);
  const tools = aiToolRunner(supabase, source, audit, process.env.MCP_WRITE_TOOLS?.trim().toLowerCase() !== "off");
  return { caller, ...tools };
}
/** The MCP door: tools run as the member who holds the bearer token, gated by their company's plan. */
export const getMcpContainer = (accessToken: string) => getToolContainer(accessToken, "mcp");
/** The REST API door: the same tool layer and the same checks, reached over plain HTTP. */
export const getApiContainer = (accessToken: string) => getToolContainer(accessToken, "api");

/** Wires the public site agent (site agent door 3). No cookie and no database: only the Claude key, read here, and the site's own text. */
export function getSiteAgentContainer() {
  return { askSiteAgent: makeAskSiteAgent(claudeSiteAgent({ apiKey: process.env.ANTHROPIC_API_KEY, knowledge: siteKnowledge() })) };
}

/** The MCP protocol handler and a per-member ceiling (a model can loop), kept here so the route imports no adapter. */
export const handleMcp = handleMcpMessage;
export { serverIcons } from "@/infrastructure/mcp/protocol";
const mcpPerMember = createRateLimiter({ limit: 60, windowMs: 60_000 });
export const checkMcpRate = (userId: string) => mcpPerMember(userId);
const apiLimiters = new Map<number, ReturnType<typeof createRateLimiter>>();
/** Per-member API limit, set by the plan's calls a minute (one limiter per distinct limit). */
export function checkApiRate(userId: string, callsPerMinute: number) {
  let limiter = apiLimiters.get(callsPerMinute);
  if (!limiter) {
    limiter = createRateLimiter({ limit: callsPerMinute, windowMs: 60_000 });
    apiLimiters.set(callsPerMinute, limiter);
  }
  return limiter(userId);
}
export { accessOf, hasDeveloperAccess, planAllows, planAccessMessage } from "@/domain/billing/plan-access";
export { resolveRoute, statusForFailure } from "@/domain/public-api";

export type McpContainer = NonNullable<Awaited<ReturnType<typeof getMcpContainer>>>;
