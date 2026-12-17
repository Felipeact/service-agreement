import { applyAgreementCommand, type AgreementCommand, type AgreementStatus } from "@/domain/agreement";
import { applyContractCommand, type ContractCommand, type ContractStatus } from "@/domain/contract";
import type { TransitionErrorCode } from "@/domain/transition";
import type { AgreementRepository, CommitFailure, CommitResult, ContractRepository } from "@/application/ports";

/** A refusal is a value the caller shows; infrastructure failures are thrown (door 2). */
export type UseCaseResult<S> =
  | { ok: true; status: S; eventId: string }
  | { ok: false; error: { code: TransitionErrorCode | CommitFailure; from?: S; command: string } };

/** `revise` takes the current version from the stored agreement, so callers do not pass it. */
export type AgreementInput =
  | Exclude<AgreementCommand, { type: "revise" }>
  | { type: "revise" };

function committed<S>(result: CommitResult, status: S, from: S, command: string): UseCaseResult<S> {
  if (result.ok) return { ok: true, status, eventId: result.eventId };
  return { ok: false, error: { code: result.code, from, command } };
}

export function makeTransitionAgreement(agreements: AgreementRepository) {
  return async function transitionAgreement(input: {
    agreementId: string;
    command: AgreementInput;
  }): Promise<UseCaseResult<AgreementStatus>> {
    const { agreementId, command } = input;
    const record = await agreements.findById(agreementId);
    if (!record) return { ok: false, error: { code: "not_found", command: command.type } };

    const domainCommand: AgreementCommand =
      command.type === "revise" ? { type: "revise", versionNo: record.versionNo } : command;
    const decision = applyAgreementCommand(record.status, domainCommand);
    if (!decision.ok) return decision;

    const result = await agreements.commitTransition(agreementId, record.status, decision.event);
    return committed(result, decision.status, record.status, command.type);
  };
}

export function makeTransitionContract(contracts: ContractRepository) {
  return async function transitionContract(input: {
    contractId: string;
    command: ContractCommand;
  }): Promise<UseCaseResult<ContractStatus>> {
    const { contractId, command } = input;
    const record = await contracts.findById(contractId);
    if (!record) return { ok: false, error: { code: "not_found", command: command.type } };

    const decision = applyContractCommand(record.status, command);
    if (!decision.ok) return decision;

    const result = await contracts.commitTransition(contractId, record.status, decision.event);
    return committed(result, decision.status, record.status, command.type);
  };
}

export { makeRequestSignInLink, makeVerifySignInCode, type SignInLinkResult } from "./sign-in";
export { makeReadImport, outcomeOf, type ReadImportResult } from "./read-import";
export { makeGenerateServiceLines, type GenerateServiceLinesResult } from "./generate-service-lines";
export { makeAskAssistant, type AskAssistantResult } from "./ask-assistant";
export { makeAskSiteAgent } from "./ask-site-agent";
export { makeRunAiTool, type ToolCaller, type ToolResult } from "./run-ai-tool";
export { makeReviewAgreement, planTypesOf, type AgreementReviewOutcome } from "./review-agreement";
export { makeApplyServiceLines, type ApplyServiceLinesResult } from "./apply-service-lines";
export { makeSetSiteTypeCount, type SiteTypeCountResult } from "./site-type-count";
export { makeSetAgreementContact, type AgreementContactResult } from "./agreement-contact";
export { makeSuggestImportTypes, type SuggestImportTypesResult, type TypeSuggestionForReview } from "./suggest-import-types";
export { makeExtractImport, makeImportProgress, type ExtractImportResult } from "./extract-import";
export { makeReissueLink, makeSendAgreement, type LinkIssueResult } from "./portal-links";
export {
  makeDecidePortal,
  makeRecordPortalView,
  makeViewPortal,
  portalDocument,
  portalScope,
  portalTemplate,
  portalLayout,
  portalTemplateText,
  portalViewState,
  type DecidePortalResult,
  type PortalDecision,
} from "./portal";
export { makeNotify, type NotifyResult } from "./notify";
export { makeStartTrial, type StartTrialInput, type StartTrialOutcome } from "./start-trial";
export { makeBilling, makeBillingEntry, type BillingLoad, type BillingFailure } from "./billing-page";
export { makeInviteMember, type InviteOutcome, type InviteState } from "./invite-member";
export { makeReceiveSignatureEvent } from "./signature-webhook";
export { makeReceiveStripeEvent } from "./stripe-webhook";
export { makeContractDocuments, makeSendForSignature, makeViewSigning, type SendForSignatureInput, type ViewSigningResult } from "./signing";
export { makeGetContractWording, makeSaveContractWording, type SaveContractWordingResult } from "./contract-wording";
export { makeDuplicateAgreementTemplate, makeEnsureStarterTemplates, makeListAgreementTemplates, type DuplicateTemplateResult, type TemplateListResult } from "./templates";
