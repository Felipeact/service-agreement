"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { SectionPanel } from "@/components/ui/section-panel";
import { Select } from "@/components/ui/select";
import { TextArea } from "@/components/ui/text-area";
import { TextInput } from "@/components/ui/text-input";
import { CHECKLIST_RESULTS, KIND_LABELS, LIMITS, REPORT_KINDS, checklistProgress, type ChecklistResult } from "@/domain/technical-reports";
import type { SaveReportPayload, SaveReportState } from "../_actions/save-report";
import { TidyAssist } from "./tidy-assist";
import { StepHeader } from "./step-header";
import { LAST_STEP, clampStep, errorPaths, firstStepWithError, stepFields } from "./steps";
import { PhotoStrip, type PhotoActions } from "./photo-strip";
import { SessionPhotos } from "./session-photos";
import type { ReportPhoto } from "@/application/ports";
import { DictationButton } from "./dictation-button";
import type { DictationState } from "../_actions/dictate";
import type { TidyState } from "../_actions/tidy-description";
import { ContractPicker, type ContractActions } from "./contract-picker";
import { toPayload } from "./state";
import { checkDraft, clearDraft, fingerprint, isOfflineFailure, readDraft, writeDraft, type LocalDraft } from "@/lib/offline-draft";

const RESULT_LABELS: Record<ChecklistResult, string> = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" };

// The form keeps every field as text; the editor turns empty text into null on the way out.
const formSchema = z.object({
  kind: z.enum(REPORT_KINDS),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the work date."),
  clientName: z.string().trim().min(1, "Enter the client's name.").max(LIMITS.name),
  siteAddress: z.string().max(300),
  clientEmail: z.string().max(254).refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email address or leave it empty."),
  authorName: z.string().trim().min(1, "Enter your name.").max(LIMITS.name),
  customerId: z.string().nullable().optional(),
  siteId: z.string().nullable().optional(),
  agreementId: z.string().nullable().optional(),
  summary: z.string().max(LIMITS.summary),
  description: z.string().max(LIMITS.description),
  recommended: z.string().max(LIMITS.name * LIMITS.recommended),
  units: z.array(
    z.object({
      id: z.string().nullable().optional(),
      tag: z.string().max(60),
      type: z.string().trim().min(1, "Enter the type of unit.").max(LIMITS.name),
      model: z.string().max(120),
      serial: z.string().max(120),
      assetId: z.string().nullable(),
      items: z.array(z.object({ description: z.string().trim().min(1, "Describe the check.").max(LIMITS.name), result: z.enum(CHECKLIST_RESULTS).nullable(), note: z.string().max(LIMITS.note) })),
    }),
  ),
});
export type EditorValues = z.infer<typeof formSchema>;

type Props = {
  reportId: string | null;
  initial: EditorValues;
  save: (id: string | null, input: SaveReportPayload) => Promise<SaveReportState>;
  /** Present on a new report only: the contract search and prefill actions. */
  contracts?: ContractActions;
  /** The AI wording suggestion for the description. */
  tidy?: (notes: string) => Promise<TidyState>;
  /** Speech to text for the description. */
  dictate?: (form: FormData) => Promise<DictationState>;
  /** The saved photos of this report and the actions to change them. Photos need a saved unit, so a new report has none. */
  photos?: { items: ReportPhoto[]; actions: PhotoActions };
};

/**
 * The note under a check. On a check marked Needs work it becomes "Work needed": the client reads it to know what is to be done,
 * and the report cannot be sent while it is empty (`readyToSend`).
 */
function ItemNote({ control, register, unitIndex, itemIndex }: { control: Control<EditorValues>; register: UseFormRegister<EditorValues>; unitIndex: number; itemIndex: number }) {
  const result = useWatch({ control, name: `units.${unitIndex}.items.${itemIndex}.result` });
  const needsWork = result === "needs_work";
  return (
    <TextInput
      id={`u${unitIndex}-i${itemIndex}-n`}
      label={needsWork ? "Work needed" : "Note (optional)"}
      placeholder={needsWork ? "What has to be done, e.g. replace the cracked belt" : undefined}
      {...register(`units.${unitIndex}.items.${itemIndex}.note`)}
    />
  );
}

/** One unit's checklist; its own component because each unit owns a nested field array. */
function ChecklistFields({ control, register, unitIndex }: { control: Control<EditorValues>; register: UseFormRegister<EditorValues>; unitIndex: number }) {
  const { fields, append, remove } = useFieldArray({ control, name: `units.${unitIndex}.items` });
  return (
    <div className="flex flex-col gap-3">
      {fields.length === 0 && <p className="text-body-md text-ink-2">No checklist items yet.</p>}
      {fields.map((field, itemIndex) => (
        <div key={field.id} className="flex flex-col gap-2 rounded-card border border-hairline p-3">
          <TextInput id={`u${unitIndex}-i${itemIndex}-d`} label="Check" {...register(`units.${unitIndex}.items.${itemIndex}.description`)} />
          <Controller
            control={control}
            name={`units.${unitIndex}.items.${itemIndex}.result`}
            render={({ field: result }) => (
              <div role="radiogroup" aria-label="Result" className="flex flex-wrap gap-2">
                {CHECKLIST_RESULTS.map((value) => (
                  <Button key={value} type="button" size="md" variant={result.value === value ? "primary" : "secondary"} aria-pressed={result.value === value} onClick={() => result.onChange(result.value === value ? null : value)}>
                    {RESULT_LABELS[value]}
                  </Button>
                ))}
              </div>
            )}
          />
          <ItemNote control={control} register={register} unitIndex={unitIndex} itemIndex={itemIndex} />
          <Button type="button" variant="ghost" onClick={() => remove(itemIndex)} className="self-start">Remove check</Button>
        </div>
      ))}
      <Button type="button" onClick={() => append({ description: "", result: null, note: "" })} className="self-start">Add a check</Button>
    </div>
  );
}

/** The draft form: one atomic save through the server action, then back to the report. */
export function ReportEditor({ reportId, initial, save, contracts, tidy, dictate, photos }: Props) {
  const router = useRouter();
  const [isSaving, startSaving] = useTransition();
  const [banner, setBanner] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, getValues, setValue, reset, trigger, formState: { errors } } = useForm<EditorValues>({ resolver: zodResolver(formSchema), defaultValues: initial });
  const units = useFieldArray({ control, name: "units" });
  const [linkedTo, setLinkedTo] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const watched = useWatch({ control, name: "units" });

  // Unsent edits live on the phone so a report written with no signal is not lost (see offline-draft.ts).
  const savedBase = useRef(fingerprint(initial));
  const [found, setFound] = useState<{ kind: "restore" | "conflict"; draft: LocalDraft<EditorValues> } | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const all = useWatch({ control });
  const reviewProgress = checklistProgress((all.units ?? []).flatMap((unit) => unit?.items ?? []).map((item) => ({ description: item?.description ?? "", result: item?.result ?? null, note: null })));

  useEffect(() => {
    const check = checkDraft(readDraft<EditorValues>(window.localStorage, reportId, Date.now()), initial);
    // The copy lives in the browser, which the server cannot read, so it is read after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (check.kind === "restore" || check.kind === "conflict") setFound({ kind: check.kind, draft: check.draft });
    else clearDraft(window.localStorage, reportId);
    // Only on first load: the copy is compared with the version the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (found) return; // do not overwrite the copy the technician is still deciding about
    const timer = window.setTimeout(() => {
      const values = getValues();
      if (fingerprint(values) === savedBase.current) return;
      setStorageFailed(!writeDraft(window.localStorage, reportId, values, savedBase.current, Date.now()));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [all, found, getValues, reportId]);

  const handleSave = handleSubmit((values) => {
    setBanner(null);
    startSaving(async () => {
      let outcome: SaveReportState;
      try {
        outcome = await save(reportId, toPayload(values));
      } catch (err) {
        if (isOfflineFailure(err, navigator.onLine)) {
          setIsPending(true);
          setBanner("You're offline. Your report is kept on this phone and uploads when you're back online.");
        } else setBanner("The report could not be saved. Try again in a moment.");
        return;
      }
      if (!outcome.success) {
        setBanner(outcome.message);
        for (const [key, message] of Object.entries(outcome.errors ?? {})) setError(key as keyof EditorValues, { message });
        return;
      }
      clearDraft(window.localStorage, reportId);
      setIsPending(false);
      router.push(`/technical-reports/${outcome.id}`);
      router.refresh();
    });
  }, (invalid) => {
    // Bring the technician to the earliest step that has something to fix.
    const target = firstStepWithError(errorPaths(invalid));
    if (target !== null) goTo(target);
    setBanner("Some answers need fixing before this can be saved.");
  });

  function goTo(index: number) {
    setStep(clampStep(index));
    window.scrollTo({ top: 0 });
  }

  const handleNext = async () => {
    const isValid = await trigger(stepFields(step, units.fields.length) as Parameters<typeof trigger>[0]);
    if (isValid) goTo(step + 1);
  };

  // Enter in a one-line field moves on instead of saving by accident.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (step < LAST_STEP) void handleNext();
  };

  // When the connection returns, upload what was waiting.
  useEffect(() => {
    if (!isPending) return;
    const handleOnline = () => void handleSave();
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [isPending, handleSave]);

  const handleRestore = () => {
    if (!found) return;
    reset(found.draft.values);
    setFound(null);
  };
  const handleDiscard = () => {
    clearDraft(window.localStorage, reportId);
    setFound(null);
  };

  return (
    <form onSubmit={handleSave} onKeyDown={handleKeyDown} className="flex flex-col gap-4" noValidate>
      <StepHeader current={step} onGo={(index) => { if (index <= step) goTo(index); else void handleNext(); }} />
      {found && (
        <div role="status" className="flex flex-col gap-3 rounded-card bg-surface ring-1 ring-ink/5 p-4">
          <p className="text-body-md font-medium">
            {found.kind === "conflict"
              ? "This report was changed since you started editing it on this phone. Choose which version to keep."
              : "You have changes on this phone that were not uploaded yet."}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="primary" onClick={handleRestore}>Keep my changes</Button>
            <Button type="button" onClick={handleDiscard}>{found.kind === "conflict" ? "Use the saved version" : "Discard them"}</Button>
          </div>
        </div>
      )}
      {isPending && <p role="status" className="rounded-card border border-hairline px-4 py-3 text-body-md text-ink-2">Waiting for a connection. Nothing is lost: it uploads on its own when you&apos;re back online.</p>}
      {storageFailed && <p role="alert" className="rounded-card border border-danger/30 bg-danger/5 px-4 py-3 text-body-md font-medium text-danger">This phone could not keep a copy of your edits. Save before you lose signal.</p>}
      {banner && <p role="alert" className="rounded-card border border-danger/30 bg-danger/5 px-4 py-3 text-body-md font-medium text-danger">{banner}</p>}

      {step === 0 && contracts && (
        <ContractPicker
          actions={contracts}
          getWorkDate={() => getValues("workDate")}
          linkedTo={linkedTo}
          onPick={(draft, label) => {
            setLinkedTo(label);
            setValue("customerId", draft.customerId);
            setValue("siteId", draft.siteId);
            setValue("agreementId", draft.agreementId);
            setValue("clientName", draft.clientName, { shouldValidate: true });
            setValue("siteAddress", draft.siteAddress ?? "");
            setValue("clientEmail", draft.clientEmail ?? "");
            units.replace(draft.units.map((unit) => ({ id: null, tag: unit.tag ?? "", type: unit.type, model: unit.model ?? "", serial: "", assetId: unit.assetId, items: unit.items.map((item) => ({ description: item.description, result: item.result, note: "" })) })));
          }}
        />
      )}

      {step === 0 && (
      <SectionPanel id="report-basics" title="The work">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select id="kind" label="Type of report" {...register("kind")}>
            {REPORT_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
          </Select>
          <TextInput id="workDate" label="Work date" type="date" error={errors.workDate?.message} {...register("workDate")} />
          <TextInput id="clientName" label="Client" error={errors.clientName?.message} {...register("clientName")} />
          <TextInput id="clientEmail" label="Client email" type="email" error={errors.clientEmail?.message} {...register("clientEmail")} />
          <TextInput id="siteAddress" label="Site address" className="sm:col-span-2" error={errors.siteAddress?.message} {...register("siteAddress")} />
          <TextInput id="authorName" label="Your name" error={errors.authorName?.message} {...register("authorName")} />
        </div>
      </SectionPanel>
      )}

      {step === 1 && (
        <SectionPanel id="report-units" title="Units" note="Add each unit you worked on. You answer its checklist on the next step.">
          <div className="flex flex-col gap-4">
            {units.fields.length === 0 && <p className="text-body-md text-ink-2">No units yet. You can write a report without one, or add the units you worked on.</p>}
            {units.fields.map((field, index) => (
              <fieldset key={field.id} className="flex flex-col gap-3 rounded-card border border-hairline p-3 sm:p-4">
                <legend className="px-1 text-body-md font-semibold">Unit {index + 1}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextInput id={`u${index}-tag`} label="Tag (e.g. RTU-3)" {...register(`units.${index}.tag`)} />
                  <TextInput id={`u${index}-type`} label="Type of unit" error={errors.units?.[index]?.type?.message} {...register(`units.${index}.type`)} />
                  <TextInput id={`u${index}-model`} label="Model" {...register(`units.${index}.model`)} />
                  <TextInput id={`u${index}-serial`} label="Serial number" {...register(`units.${index}.serial`)} />
                </div>
                <Button type="button" variant="ghost" onClick={() => units.remove(index)} className="self-start">Remove unit</Button>
              </fieldset>
            ))}
            <Button type="button" onClick={() => units.append({ tag: "", type: "", model: "", serial: "", assetId: null, items: [] })} className="self-start">Add a unit</Button>
          </div>
        </SectionPanel>
      )}

      {step === 3 && (
        <SectionPanel id="report-checks" title="Checklists and photos" note="Answer each unit's checklist and add its photos.">
          {photos && reportId && <SessionPhotos reportId={reportId} unitIds={(watched ?? []).map((unit) => unit.id ?? null)} existing={photos.items} actions={photos.actions} />}
          <div className="flex flex-col gap-4">
            {units.fields.length === 0 && <p className="text-body-md text-ink-2">No units to check. Go back to add one, or continue.</p>}
            {units.fields.map((field, index) => {
              const progress = checklistProgress((watched?.[index]?.items ?? []).map((item) => ({ description: item.description, result: item.result, note: null })));
              const label = watched?.[index]?.tag || watched?.[index]?.type || `Unit ${index + 1}`;
              return (
                <fieldset key={field.id} className="flex flex-col gap-3 rounded-card border border-hairline p-3 sm:p-4">
                  <legend className="px-1 text-body-md font-semibold">{label} · {progress.answered} of {progress.total} answered</legend>
                  <ChecklistFields control={control} register={register} unitIndex={index} />
                  {photos && reportId && watched?.[index]?.id ? (
                    <PhotoStrip reportId={reportId} unitId={watched[index]!.id as string} unitIndex={index} photos={photos.items.filter((photo) => photo.unitId === watched[index]!.id)} actions={photos.actions} />
                  ) : (
                    <p className="text-body-md text-ink-2">Save the draft to add photos to this unit.</p>
                  )}
                </fieldset>
              );
            })}
          </div>
        </SectionPanel>
      )}

      {step === 2 && (
      <SectionPanel id="report-notes" title="What you found and did">
        <div className="flex flex-col gap-4">
          <TextArea id="summary" label="Summary" hint="One or two lines the client reads first." rows={3} error={errors.summary?.message} {...register("summary")} />
          <TextArea id="description" label="Description of the work" rows={6} error={errors.description?.message} {...register("description")} />
          {dictate && (
            <DictationButton
              dictate={dictate}
              onText={(text) => { const current = getValues("description").trim(); setValue("description", current === "" ? text : `${current}\n${text}`, { shouldDirty: true, shouldValidate: true }); }}
            />
          )}
          {tidy && <TidyAssist tidy={tidy} getNotes={() => getValues("description")} onAccept={(text) => setValue("description", text, { shouldDirty: true, shouldValidate: true })} />}
          <TextArea id="recommended" label="Recommended work" hint="One item per line." rows={4} error={errors.recommended?.message} {...register("recommended")} />
        </div>
      </SectionPanel>
      )}

      {step === LAST_STEP && (
        <SectionPanel id="report-review" title="Check before saving" note="Saving keeps this as a draft. You send it from the report page.">
          <dl className="grid gap-x-6 gap-y-3 text-body-md sm:grid-cols-2">
            <div><dt className="text-ink-2">Client</dt><dd className="font-medium">{all.clientName || "Not entered"}</dd></div>
            <div><dt className="text-ink-2">Work date</dt><dd className="font-medium">{all.workDate || "Not entered"}</dd></div>
            <div><dt className="text-ink-2">Type of report</dt><dd className="font-medium">{all.kind ? KIND_LABELS[all.kind] : "Not entered"}</dd></div>
            <div><dt className="text-ink-2">Units</dt><dd className="font-medium">{units.fields.length}</dd></div>
            <div><dt className="text-ink-2">Checks answered</dt><dd className="font-medium">{reviewProgress.answered} of {reviewProgress.total}</dd></div>
            <div><dt className="text-ink-2">Description</dt><dd className="font-medium">{(all.description ?? "").trim() === "" ? "Empty" : "Written"}</dd></div>
          </dl>
        </SectionPanel>
      )}

      {/* Below 1024px the step's buttons stay on screen at the bottom, clear of the home indicator, like an app's toolbar (SP-10; pill buttons on the frosted bar, SP-21). */}
      <div className="field-action-bar flex items-center gap-2 sm:justify-between max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:-mx-4 max-lg:bg-[#f9fafb]/90 max-lg:px-4 max-lg:pt-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:shadow-[0_-1px_0_rgba(3,7,18,.08)] max-lg:backdrop-blur-xl [&>button]:max-sm:flex-[2] max-lg:[&_button]:h-[52px] max-lg:[&_button]:rounded-full max-lg:[&_button]:text-[16px] max-lg:[&_button]:transition-transform max-lg:[&_button:active]:scale-[0.97]">
        <div className="flex gap-2">
          {step === 0 ? <Button type="button" onClick={() => router.back()} disabled={isSaving}>Cancel</Button> : <Button type="button" onClick={() => goTo(step - 1)} disabled={isSaving}>Back</Button>}
          {step < LAST_STEP && <Button type="submit" variant="ghost" disabled={isSaving}>{isSaving ? "Saving…" : "Save draft"}</Button>}
        </div>
        {step < LAST_STEP ? <Button type="button" variant="primary" onClick={() => void handleNext()}>Next</Button> : <Button type="submit" variant="primary" disabled={isSaving}>{isSaving ? "Saving…" : "Save draft"}</Button>}
      </div>
    </form>
  );
}
