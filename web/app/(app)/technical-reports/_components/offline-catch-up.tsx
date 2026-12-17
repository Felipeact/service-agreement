"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ASSISTANT_NAME, NAMEPLATE_MAX_BASE64, blankAssistantDraft, type AssistantDraft, type AssistantTurn } from "@/domain/technical-reports/assistant";
import { applyNameplateTo, awaitingTranscript, interviewNotes, interviewProgress, interviewTurns, interviewUnitCount, withUnits, type InterviewAnswer } from "@/domain/technical-reports/offline-interview";
import { clearInterview, listAnswers, readAudio, saveTranscript } from "@/lib/offline-interview-store";
import { listSessionPhotos } from "@/lib/session-photos";
import { fingerprint, readDraft, writeDraft } from "@/lib/offline-draft";
import type { DictationState } from "../_actions/dictate";
import type { AssistantTurnState, NameplateState } from "../_actions/assistant";
import { TYPING_HREF, toEditorValues } from "./assistant-session";
import type { EditorValues } from "./report-editor";

type Props = {
  blank: EditorValues;
  dictate: (form: FormData) => Promise<DictationState>;
  turn: (input: { draft: AssistantDraft; turns: AssistantTurn[] }) => Promise<AssistantTurnState>;
  readPlate: (input: { mime: "image/jpeg"; base64: string }) => Promise<NameplateState>;
};

/** A blob as base64 without the data-URL prefix, for the nameplate reader. */
function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const NO_SPEECH = /no speech/i;

/**
 * Turns an interview recorded with no signal (SP-8) into a draft: each spoken answer is transcribed, the whole interview goes to the
 * assistant as one conversation, the nameplate photos are read onto their units, and the draft opens in the editor for the technician to
 * check and save. Transcripts are kept as they arrive, so a dropped signal half way never transcribes the same answer twice. Shows
 * nothing when the phone holds no offline answers.
 */
export function OfflineCatchUp({ blank, dictate, turn, readPlate }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [step, setStep] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The answers live in the browser's storage, so they can only be read after hydration.
  useEffect(() => {
    void listAnswers().then(setAnswers);
  }, []);

  if (answers.length === 0) return null;
  const progress = interviewProgress(answers);

  const handleCatchUp = async () => {
    setNotice(null);
    if (!navigator.onLine) return setNotice("Still no signal. Try again when you have a connection.");
    if (readDraft(window.localStorage, null, Date.now()) && !window.confirm("You have a typed report you didn't save on this phone. Replace it with the one from your offline answers?")) return;

    let current = await listAnswers();
    const pending = awaitingTranscript(current);
    for (const [index, answer] of pending.entries()) {
      setStep(`Listening to your answers (${index + 1} of ${pending.length})…`);
      const audio = await readAudio(answer.id);
      let text = "";
      if (audio) {
        const form = new FormData();
        form.append("audio", new File([audio], `answer.${audio.type.includes("mp4") ? "m4a" : "webm"}`, { type: audio.type }));
        const heard = await dictate(form).catch(() => ({ success: false, message: "Dictation is not available right now." }) as DictationState);
        if (!heard.success && !NO_SPEECH.test(heard.message)) {
          setStep(null);
          return setNotice(`${heard.message} Your answers are still on this phone.`);
        }
        text = heard.success ? heard.text : "";
      }
      await saveTranscript(answer, text);
      current = current.map((item) => (item.id === answer.id ? { ...item, transcript: text } : item));
    }

    setStep(`${ASSISTANT_NAME} is filling in the report…`);
    const turns = interviewTurns(current);
    const empty = { ...blankAssistantDraft(), kind: blank.kind };
    let draft: AssistantDraft = empty;
    if (turns.length > 0) {
      const outcome = await turn({ draft: empty, turns }).catch(() => ({ success: false, message: "" }) as AssistantTurnState);
      // When the assistant cannot answer, the technician's own words go into the description, so nothing said is lost.
      draft = outcome.success ? outcome.draft : { ...empty, description: interviewNotes(current) };
    }
    draft = withUnits(draft, interviewUnitCount(current));

    const plates = current.filter((answer) => answer.key === "nameplate" && !answer.skipped && answer.unit !== null);
    if (plates.length > 0) {
      setStep("Reading the nameplates…");
      const photos = await listSessionPhotos();
      for (const plate of plates) {
        const photo = photos.find((item) => item.id === plate.id);
        if (!photo) continue;
        const base64 = await toBase64(photo.blob).catch(() => "");
        if (base64 === "" || base64.length > NAMEPLATE_MAX_BASE64) continue;
        const read = await readPlate({ mime: "image/jpeg", base64 }).catch(() => null);
        if (read?.success) draft = applyNameplateTo(draft, plate.unit!, read);
      }
    }

    const values = toEditorValues(blank, draft, false);
    if (!writeDraft(window.localStorage, null, values, fingerprint(blank), Date.now())) {
      setStep(null);
      return setNotice("This phone could not keep the draft. Your answers are still here; try again.");
    }
    // The audio is no longer needed once the words are in the draft. The photos stay: they are added after the draft is saved.
    await clearInterview();
    router.push(TYPING_HREF);
  };

  return (
    <section aria-label="Answers recorded offline" className="mx-auto mb-3 flex w-full max-w-[420px] flex-col gap-3 rounded-panel border border-action-glow bg-action-tint p-4">
      <div className="flex items-start gap-3">
        <WifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-action" />
        <div className="flex flex-col gap-1">
          <p className="text-body-md font-semibold">You recorded a report with no signal</p>
          <p className="text-body-md text-ink-2">
            {progress.recorded} answer{progress.recorded === 1 ? "" : "s"}
            {progress.photos > 0 ? ` and ${progress.photos} photo${progress.photos === 1 ? "" : "s"}` : ""} on this phone. {ASSISTANT_NAME} fills in the draft and you check it before saving.
          </p>
        </div>
      </div>
      {step && <p role="status" aria-live="polite" className="text-body-md text-ink-2">{step}</p>}
      {notice && <p role="alert" className="text-body-md text-danger">{notice}</p>}
      <Button type="button" variant="primary" className="h-12" disabled={step !== null} onClick={() => void handleCatchUp()}>Fill in the report</Button>
    </section>
  );
}
