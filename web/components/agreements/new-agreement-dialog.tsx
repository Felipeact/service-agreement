"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import type { AssetTypeOption, SiteOption } from "@/application/ports";
import type { AddEquipmentState } from "@/app/(app)/new-agreement-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { Select } from "@/components/ui/select";
import { TextInput } from "@/components/ui/text-input";
import { EquipmentPicker, pickedItems, pickedTotal, type PickedCounts } from "./pick-list";
import { NoticeText, ProgressLine } from "./new-agreement-text";
import { AgreementThinking } from "./agreement-thinking";
import { useItemWords } from "@/components/shell/item-words";
import { formatFileSize, IMPORT_ACCEPT, validateImportFile } from "@/domain/imports";
import { itemText } from "@/domain/org-settings";
import { runExtraction, uploadFile, uploadMessage, type ConfirmState, type ExtractState, type ReadState, type StartState } from "@/components/imports/state";
import { presetLabel } from "@/domain/agreement/template";
import {
  FILE_HINT,
  firstCustomerChoice,
  LIST_FAILED,
  LIST_NOT_ADDED,
  NEW_CHOICE,
  STANDARD_CHOICE,
  STANDARD_NAME,
  START_MESSAGES,
  startNotice,
  TEMPLATES_UNAVAILABLE,
  type DialogTemplate,
  type NewAgreementInput,
  type Phase,
  type StartAgreementState,
} from "./new-agreement-state";

type Customer = { id: string; name: string };

export type NewAgreementActions = {
  start: (input: NewAgreementInput) => Promise<StartAgreementState>;
  startImport: (siteId: string, formData: FormData) => Promise<StartState>;
  confirmImport: (jobId: string) => Promise<ConfirmState>;
  readImport: (jobId: string) => Promise<ReadState>;
  extractImport: (jobId: string) => Promise<ExtractState>;
  /** Adds a clean list to the site without a review; `needs_review` when something in it needs a person. */
  /** Fixes the extracted list (types, lengths, repeats) and adds it to the site, so no review screen is needed. */
  fixAndCommitImport?: (jobId: string) => Promise<{ status: string }>;
  /** Adds equipment picked by hand to the site; with `assetTypes`, it turns on the Pick by hand tab. */
  addEquipment?: (siteId: string, items: { assetTypeId: string; quantity: number }[]) => Promise<AddEquipmentState>;
  /** Builds the new agreement's service lines from the equipment now on its site. A failure is not fatal: the agreement page offers the same button. */
  generateLines?: (agreementId: string) => Promise<{ status: string }>;
};

/** How the equipment gets onto the site: a list uploaded now, units picked by hand, or nothing yet. */
type IntakeMode = "upload" | "pick" | "later";

type Props = {
  customers: Customer[];
  /** Every active site, each with the agreement already live on it, if any. */
  sites: SiteOption[];
  actions: NewAgreementActions;
  /** The org's own templates, or `null` when they could not be listed (the dialog still starts a Standard agreement). */
  templates: DialogTemplate[] | null;
  /** The template version chosen when the dialog opens; Standard agreement when absent or not in `templates`. */
  initialTemplateVersionId?: string;
  /** Controlled mode, for a page that opens the dialog itself (the Imports drop banner); without it the dialog brings its own button. */
  open?: boolean;
  /** Called when the dialog closes, however it closed. */
  onClose?: () => void;
  /** A file already chosen or dropped, taken into the drop zone when the dialog opens. */
  initialFile?: File | null;
  /** The equipment types the org services, for Pick by hand. */
  assetTypes?: AssetTypeOption[];
};

/**
 * "New agreement": a dialog that leads with the equipment list (drag it in or choose a file) and then asks who it is
 * for. The customer and the site can each be an existing one or a new one added on the spot. Submitting creates what is
 * missing, starts the draft, sends the list to the site and carries on to the list's review, so the estimator never
 * leaves the flow to add a customer or a site first.
 */
export function NewAgreementDialog({ customers, sites, actions, templates, initialTemplateVersionId, open: controlledOpen, onClose, initialFile, assetTypes }: Props) {
  const words = useItemWords();
  const router = useRouter();
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The tab bar's + on a phone holds a second launcher beside the page's own button, so the title id is unique per dialog.
  const titleId = useId();
  const offered = [...(templates ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const startingTemplate = offered.some((template) => template.versionId === initialTemplateVersionId) ? (initialTemplateVersionId as string) : STANDARD_CHOICE;
  const [template, setTemplate] = useState(startingTemplate);
  const [customer, setCustomer] = useState(firstCustomerChoice(customers));
  const [customerName, setCustomerName] = useState("");
  const [site, setSite] = useState("");
  const [siteName, setSiteName] = useState("");
  const [address, setAddress] = useState("");
  const [mode, setMode] = useState<IntakeMode>("upload");
  const [picked, setPicked] = useState<PickedCounts>({});
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [notice, setNotice] = useState<{ text: string; href?: string; linkText?: string } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [created, setCreated] = useState<{ customerId?: string; siteId?: string }>({});
  // Set when the work is done and the browser is on its way to the agreement; the thinking screen stays until the page changes.
  const [leavingTo, setLeavingTo] = useState<string | null>(null);
  const leaving = leavingTo !== null && pathname !== leavingTo;
  const thinking = phase !== "idle" || leaving;
  // The dialog stays open, under the thinking screen, until the browser reaches the agreement; then it closes.
  useEffect(() => {
    if (leavingTo !== null && pathname === leavingTo && dialogRef.current?.open) dialogRef.current.close();
  }, [pathname, leavingTo]);
  // A page kept hidden after the browser leaves it must not bring the dialog back when it is shown again.
  useEffect(() => {
    if (leavingTo === null) return;
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [leavingTo]);
  const [pending, startTransition] = useTransition();

  const newCustomer = customer === NEW_CHOICE;
  const customerSites = sites.filter((option) => option.customerId === customer);
  const freeSites = customerSites.filter((option) => !option.liveAgreement);
  const newSite = newCustomer || site === NEW_CHOICE;
  const busy = pending || phase !== "idle";
  const chosenTemplate = offered.find((option) => option.versionId === template);

  function open() {
    dialogRef.current?.showModal();
  }

  // A page that owns the open state drives the native dialog from it, taking in any file it already holds.
  useEffect(() => {
    if (controlledOpen === undefined) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (controlledOpen && !dialog.open) {
      setTemplate(startingTemplate);
      if (initialFile) chooseFile(initialFile);
      dialog.showModal();
    } else if (!controlledOpen && dialog.open) {
      dialog.close();
    }
    // chooseFile only reads state set here; the effect runs when the page opens or closes the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlledOpen]);

  function close() {
    dialogRef.current?.close();
  }

  /** Leaves for another page. The dialog stays open under the thinking screen and closes itself once the page has changed. */
  function go(href: string) {
    setLeavingTo(href.split("?")[0] ?? href);
    // Should the page never change, the thinking screen does not stay forever.
    setTimeout(() => setLeavingTo(null), 15000);
    router.push(href);
  }

  function reset() {
    setLeavingTo(null);
    setTemplate(startingTemplate);
    setCustomer(firstCustomerChoice(customers));
    setCustomerName("");
    setSite("");
    setSiteName("");
    setAddress("");
    setFile(null);
    setMode("upload");
    setPicked({});
    setFileError(null);
    setErrors({});
    setNotice(null);
    setPhase("idle");
    setProgress(null);
    setCreated({});
    onClose?.();
  }

  function chooseCustomer(next: string) {
    setCustomer(next);
    setErrors((current) => ({ ...current, customer: undefined, customerName: undefined, site: undefined }));
    // A customer with no free site can only take a new one, so there is nothing to choose.
    const free = sites.filter((option) => option.customerId === next && !option.liveAgreement);
    setSite(next && next !== NEW_CHOICE && free.length === 0 ? NEW_CHOICE : "");
  }

  function chooseFile(next: File | null) {
    setFile(next);
    if (!next) return setFileError(null);
    const checked = validateImportFile({ name: next.name, size: next.size });
    setFileError(checked.ok ? null : checked.message);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (mode === "upload" && file && fileError) return;
    setErrors({});
    setNotice(null);
    if (mode === "pick" && pickedTotal(picked) === 0) return setNotice({ text: itemText("Pick at least one piece of equipment, or choose Add later.", words) });

    // Set before the transition, so the first step shows at once: an update made inside an async transition waits for it to end.
    setPhase("creating");
    startTransition(async () => {
      const input = {
        // A customer or site made on an earlier try is used as it is, never created twice.
        customer: created.customerId ?? customer,
        customerName,
        site: created.siteId ?? site,
        siteName,
        address,
        templateVersionId: template,
      };
      const started = await actions.start(input);

      if (started.status === "invalid") {
        setErrors(started.errors);
        return setPhase("idle");
      }
      if (started.status === "open_exists") {
        setNotice({ text: `${started.number} is already in progress for this site.`, href: `/agreements/${started.agreementId}`, linkText: `Open ${started.number}` });
        return setPhase("idle");
      }
      if (started.status === "plan_limit") {
        setNotice(startNotice(started));
        return setPhase("idle");
      }
      if (started.status !== "started") {
        // What an earlier try created stays, so a later refusal that carries no ids does not make the next try create it again.
        setCreated((earlier) => ({ customerId: started.customerId ?? earlier.customerId, siteId: started.siteId ?? earlier.siteId }));
        setNotice({ text: START_MESSAGES[started.status === "idle" ? "unavailable" : started.status] });
        return setPhase("idle");
      }

      const agreementHref = `/agreements/${started.agreementId}`;
      if (mode === "pick") {
        const added = await actions.addEquipment?.(started.siteId, pickedItems(picked));
        if (added?.status !== "added") {
          const partial = added?.status === "unavailable" && added.added > 0 ? ` ${added.added} of ${pickedTotal(picked)} were added; add only the rest from the site.` : "";
          setNotice({ text: itemText(`The agreement was created, but the equipment could not be added.${partial || " Add it from the site."}`, words), href: agreementHref, linkText: "Open the agreement" });
          setPhase("idle");
          return setCreated({ customerId: started.customerId, siteId: started.siteId });
        }
        setPhase("building");
        await actions.generateLines?.(started.agreementId).catch(() => null);
        return go(agreementHref);
      }
      if (!file || mode !== "upload") return go(agreementHref);

      // The list goes to the site the agreement is on; then it is read and its equipment found.
      let jobId: string | null = null;
      setPhase("uploading");
      const sent = await uploadFile(file, {
        start: async (formData) => {
          const answer = await actions.startImport(started.siteId, formData);
          if (answer.status === "started") jobId = answer.jobId;
          return answer;
        },
        confirm: actions.confirmImport,
        read: actions.readImport,
        fetch: globalThis.fetch.bind(globalThis),
        onReading: () => setPhase("reading"),
      });

      if (sent.status !== "parsed" || !jobId) {
        setNotice({ text: uploadMessage(sent) ?? LIST_FAILED, href: agreementHref, linkText: "Open the agreement" });
        setPhase("idle");
        return setCreated({ customerId: started.customerId, siteId: started.siteId });
      }

      setPhase("extracting");
      const extracted = await runExtraction(jobId, { extract: actions.extractImport, onProgress: setProgress });
      // The list is fixed here, never in a review screen: rows with no type are given one (a new type is made when none fits), long
      // fields are cut and repeats skipped, then the rows are added and the service lines built. If that cannot finish, the agreement
      // is still there: the person is told and offered the agreement, not an import page.
      if (extracted.status === "extracted" && actions.fixAndCommitImport) {
        setPhase("fixing");
        const committed = await actions.fixAndCommitImport(jobId).catch(() => ({ status: "failed" }));
        if (committed.status === "committed") {
          setPhase("building");
          await actions.generateLines?.(started.agreementId).catch(() => null);
          return go(agreementHref);
        }
      }
      setNotice({ text: extracted.status === "extracted" ? LIST_NOT_ADDED : LIST_FAILED, href: agreementHref, linkText: "Open the agreement" });
      setPhase("idle");
      setCreated({ customerId: started.customerId, siteId: started.siteId });
    });
  }

  const useFile = mode === "upload" ? file : null;
  const submitLabel = busy ? "Working…" : useFile ? "Create agreement and read the list" : "Create agreement";
  const canPick = Boolean(assetTypes && assetTypes.length > 0 && actions.addEquipment);
  const modes: { value: IntakeMode; label: string }[] = [
    { value: "upload", label: "Upload a list" },
    ...(canPick ? [{ value: "pick" as const, label: "Pick by hand" }] : []),
    { value: "later", label: "Add later" },
  ];

  return (
    <>
      {controlledOpen === undefined && (
        <Button variant="primary" onClick={open}>
          <Icon name="plus" className="size-4" />
          New agreement
        </Button>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={reset}
        onCancel={(event) => (busy || thinking) && event.preventDefault()}
        onClick={(event) => event.target === dialogRef.current && !busy && !thinking && close()}
        className="new-agreement-sheet m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden box p-0 text-ink shadow-panel backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
      >
        <form onSubmit={submit} noValidate inert={thinking} className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
          <header className="flex items-start gap-3 border-b border-hairline px-5 py-4">
            <div className="mr-auto">
              <h2 id={titleId} className="text-[17px] font-bold tracking-tight">
                New agreement
              </h2>
              <p className="text-body-md text-ink-2">Pick the customer and site, then bring in what is on site.</p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              disabled={busy}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-2 transition-colors duration-150 hover:bg-board hover:text-ink disabled:opacity-50 lg:size-8"
            >
              <Icon name="close" className="size-4" />
            </button>
          </header>
          <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
          <fieldset disabled={busy} className="flex flex-col gap-4 border-0 p-0">
            <legend className="sr-only">Who is it for?</legend>
            <Select
              id="newAgreementCustomer"
              label="Customer"
              value={customer}
              error={errors.customer}
              onChange={(event) => chooseCustomer(event.target.value)}
            >
              <option value="" disabled>
                Choose a customer
              </option>
              {customers.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
              <option value={NEW_CHOICE}>+ Add a new customer…</option>
            </Select>

            {newCustomer && (
              <TextInput
                id="newAgreementCustomerName"
                label="New customer name"
                value={customerName}
                autoComplete="organization"
                error={errors.customerName}
                onChange={(event) => setCustomerName(event.target.value)}
              />
            )}

            {customer && !newCustomer && (
              <Select id="newAgreementSite" label="Site" value={site} error={errors.site} onChange={(event) => setSite(event.target.value)}>
                <option value="" disabled>
                  Choose a site
                </option>
                {freeSites.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
                {customerSites
                  .filter((option) => option.liveAgreement)
                  .map((option) => (
                    <option key={option.id} value={option.id} disabled>
                      {`${option.name} (${option.liveAgreement!.number} in progress)`}
                    </option>
                  ))}
                <option value={NEW_CHOICE}>+ Add a new site…</option>
              </Select>
            )}

            {customer && newSite && (
              <div className="flex flex-col gap-4">
                <TextInput
                  id="newAgreementSiteName"
                  label="New site name"
                  value={siteName}
                  error={errors.siteName}
                  onChange={(event) => setSiteName(event.target.value)}
                />
                <TextInput
                  id="newAgreementAddress"
                  label="Address (optional)"
                  value={address}
                  autoComplete="street-address"
                  error={errors.address}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </div>
            )}
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Select
              id="newAgreementTemplate"
              label="Template"
              value={template}
              disabled={busy}
              error={errors.templateVersionId}
              onChange={(event) => {
                setTemplate(event.target.value);
                setErrors((current) => ({ ...current, templateVersionId: undefined }));
                setNotice(null);
              }}
            >
              <option value={STANDARD_CHOICE}>{STANDARD_NAME}</option>
              {offered.map((option) => (
                <option key={option.versionId} value={option.versionId}>
                  {option.name}
                </option>
              ))}
            </Select>
            {templates === null ? (
              <p className="text-label-sm text-ink-2">{TEMPLATES_UNAVAILABLE}</p>
            ) : (
              <p className="text-label-sm text-ink-2">
                {chosenTemplate?.description && <span className="block">{chosenTemplate.description}</span>}
                <span className="block font-medium">{presetLabel(chosenTemplate?.presetLines ?? 0, chosenTemplate?.termMonths ?? null)}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div role="tablist" aria-label={itemText("Equipment on site", words)} className="relative -mx-1 flex gap-1 overflow-x-auto px-1">
              {modes.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={mode === option.value}
                  disabled={busy}
                  onClick={() => setMode(option.value)}
                  className={`inline-flex h-11 shrink-0 items-center rounded-control px-3 text-body-md font-semibold whitespace-nowrap transition-colors duration-150 lg:h-9 ${
                    mode === option.value ? "bg-surface text-ink shadow-card ring-1 ring-ink/5" : "text-ink-nav hover:bg-board hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {mode === "upload" && (
              <FileDropzone
                id="newAgreementFile"
                label={itemText("Customer's equipment list (optional)", words)}
                accept={IMPORT_ACCEPT}
                hint={FILE_HINT}
                file={file}
                sizeLabel={file ? formatFileSize(file.size) : undefined}
                error={fileError}
                disabled={busy}
                onFile={chooseFile}
              />
            )}
            {mode === "pick" && assetTypes && <EquipmentPicker types={assetTypes} picked={picked} onChange={setPicked} disabled={busy} />}
            {mode === "later" && (
              <div className="flex flex-col gap-1 rounded-control border border-dashed border-line-strong bg-ground px-4 py-5 text-body-md">
                <p className="font-semibold text-ink">{itemText("Skip equipment intake for now", words)}</p>
                <p className="text-ink-2">{itemText("Start drafting the agreement terms immediately. Once you add or import equipment to the site later, the service lines can be built from what is on site.", words)}</p>
              </div>
            )}
          </div>

          <div role="status" aria-live="polite" className="min-h-5 text-body-md text-ink-2">
            <ProgressLine phase={phase} progress={progress} />
          </div>
          {notice && (
            <p role="alert" className="rounded-control bg-attention-bg px-3 py-2.5 text-body-md text-attention-fg">
              <NoticeText text={notice.text} />{" "}
              {notice.href && (
                <Link href={notice.href} className="inline-flex min-h-11 items-center font-semibold underline lg:min-h-0">
                  {notice.linkText}
                </Link>
              )}
            </p>
          )}

          <footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy || Boolean(mode === "upload" && file && fileError)}>
              {submitLabel}
            </Button>
          </footer>
          </div>
        </form>
        {/* Over the form, inside this same dialog: a second modal would stack one on another. */}
        <AgreementThinking phase={phase} progress={progress} leaving={leaving} />
      </dialog>
    </>
  );
}
