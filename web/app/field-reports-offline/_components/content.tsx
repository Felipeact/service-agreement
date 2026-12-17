"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, CircleStop, Plus, RotateCcw, SkipForward, Undo2, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Note, Orb, Pill, Screen, ScreenHeader } from "@/app/(app)/technical-reports/_components/assistant-views";
import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";
import { OFFLINE_DONE, OFFLINE_TITLE, interviewProgress, nextQuestion, type InterviewAnswer, type InterviewQuestion, type MoreChoice } from "@/domain/technical-reports/offline-interview";
import { clearInterview, keepAnswer, listAnswers, removeAnswer } from "@/lib/offline-interview-store";
import { keepSessionPhoto, removeSessionPhoto } from "@/lib/session-photos";
import { reencodeToJpeg } from "@/lib/reencode-image";
import { keepScreenOn } from "@/lib/capture-sources";
import { makeAnswerEnd } from "@/lib/answer-end";

/** Where the answers are turned into a report once there is signal: the assistant page, signed in. */
export const CATCH_UP_HREF = "/technical-reports/assistant?catch-up=1";

type Phase = "start" | "asking" | "recording" | "photo" | "choice" | "done";

/** The phone's own voice, which works with no signal. Resolves when it has finished, or after a fair time if the browser never says so. */
function say(text: string): Promise<void> {
  return new Promise((resolve) => {
    const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") return resolve();
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    const fallback = window.setTimeout(resolve, 2_000 + text.length * 90);
    const finish = () => { window.clearTimeout(fallback); resolve(); };
    utterance.onend = finish;
    utterance.onerror = finish;
    synth.speak(utterance);
  });
}

/** The recording format this browser can make: webm on Android and desktop, mp4 on iPhone. Both are what dictation accepts. */
function recordingType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type));
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * The offline interview. Pacts asks each question in the phone's voice, records the answer until the technician goes quiet, and keeps it
 * on the phone. Photos are taken with the phone's camera. Nothing leaves the phone here: once signal returns, the technician opens the
 * assistant and the answers become a draft to check.
 */
export function OfflineInterview() {
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [phase, setPhase] = useState<Phase>("start");
  const [question, setQuestion] = useState<InterviewQuestion | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const answersRef = useRef<InterviewAnswer[]>([]);
  const mic = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const poll = useRef<number | null>(null);
  const runId = useRef(0);
  const releaseScreen = useRef<(() => void) | null>(null);
  const level = useRef<number | null>(null);
  const photoInput = useRef<HTMLInputElement | null>(null);

  // What was recorded earlier lives in the browser's storage, so it can only arrive after hydration.
  useEffect(() => {
    void listAnswers().then((saved) => {
      answersRef.current = saved;
      setAnswers(saved);
      setIsLoaded(true);
    });
    const handleConnection = () => setIsOnline(navigator.onLine);
    handleConnection();
    window.addEventListener("online", handleConnection);
    window.addEventListener("offline", handleConnection);
    return () => {
      window.removeEventListener("online", handleConnection);
      window.removeEventListener("offline", handleConnection);
      stopEverything();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setAll = (next: InterviewAnswer[]) => {
    answersRef.current = next;
    setAnswers(next);
  };

  function stopRecording() {
    if (poll.current !== null) window.clearInterval(poll.current);
    poll.current = null;
    level.current = null;
  }

  function stopEverything() {
    runId.current += 1;
    stopRecording();
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.ondataavailable = null;
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    recorder.current = null;
    window.speechSynthesis?.cancel();
    mic.current?.getTracks().forEach((track) => track.stop());
    mic.current = null;
    void context.current?.close().catch(() => undefined);
    context.current = null;
    analyser.current = null;
    releaseScreen.current?.();
    releaseScreen.current = null;
  }

  /** Drops a recording under way without keeping it, for Ask again and Back. */
  function cancelRecording() {
    stopRecording();
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    recorder.current = null;
  }

  /** Asks the next question, or ends the interview when there is none. */
  async function askNext() {
    cancelRecording();
    const run = ++runId.current;
    const next = nextQuestion(answersRef.current);
    setQuestion(next);
    if (!next) {
      setPhase("done");
      await say(OFFLINE_DONE);
      if (run === runId.current) stopEverything();
      return;
    }
    setPhase("asking");
    await say(next.ask);
    if (run !== runId.current) return;
    if (next.kind === "voice") startRecording(next, run);
    else setPhase(next.kind === "photo" ? "photo" : "choice");
  }

  /** Records one answer until the technician has been quiet for a moment, then keeps it and moves on. */
  function startRecording(asked: InterviewQuestion, run: number) {
    const stream = mic.current;
    if (!stream) return;
    const type = recordingType();
    const chunks: Blob[] = [];
    const media = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
    recorder.current = media;
    let wasHeard = false;
    let isSkipped = false;
    media.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    media.onstop = () => {
      if (run !== runId.current) return;
      const blob = new Blob(chunks, { type: media.mimeType || type || "audio/webm" });
      const skipped = isSkipped || !wasHeard || blob.size === 0;
      void saveAndContinue({ id: newId(), key: asked.key, unit: asked.unit, kind: "voice", ask: asked.ask, skipped, takenAt: Date.now() }, skipped ? undefined : blob);
    };
    media.start(1_000);
    setPhase("recording");
    const check = makeAnswerEnd(Date.now());
    const samples = new Float32Array(analyser.current?.fftSize ?? 2048);
    poll.current = window.setInterval(() => {
      let value = 0;
      if (analyser.current) {
        analyser.current.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        value = Math.sqrt(sum / samples.length);
      }
      level.current = Math.min(1, value * 4);
      const state = check(value, Date.now());
      if (state === "speaking") wasHeard = true;
      if (state === "done" || state === "silent") {
        isSkipped = state === "silent";
        finishAnswer();
      }
    }, 100);
    finishRef.current = (skip: boolean) => {
      if (skip) isSkipped = true;
      else wasHeard = true;
      finishAnswer();
    };
  }

  const finishRef = useRef<(skip: boolean) => void>(() => undefined);

  function finishAnswer() {
    stopRecording();
    // The buttons go at once, so a second tap can never land on the next question's recording.
    setIsSaving(true);
    setPhase("asking");
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    recorder.current = null;
  }

  async function saveAndContinue(answer: InterviewAnswer, audio?: Blob) {
    setIsSaving(true);
    const isKept = await keepAnswer(answer, audio);
    setIsSaving(false);
    if (!isKept) {
      stopEverything();
      setPhase("start");
      setNotice("This phone could not keep that answer. Free up some space, or type the report once you have signal.");
      return;
    }
    setAll([...answersRef.current, answer]);
    void askNext();
  }

  const handleStart = async () => {
    setNotice(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("This browser can't record answers. Type the report once you have signal.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      mic.current = stream;
      const audioContext = new AudioContext();
      const node = audioContext.createAnalyser();
      node.fftSize = 2048;
      audioContext.createMediaStreamSource(stream).connect(node);
      context.current = audioContext;
      analyser.current = node;
    } catch {
      setNotice("Allow the microphone in your browser settings, then tap Start again.");
      return;
    }
    const screen = keepScreenOn(navigator as unknown as Parameters<typeof keepScreenOn>[0], document);
    releaseScreen.current = screen.release;
    void askNext();
  };

  const handlePause = () => {
    stopEverything();
    setPhase("start");
  };

  /** Back: forgets the last answer (and its photo) and asks that question again. */
  const handleUndo = async () => {
    const last = answersRef.current.at(-1);
    if (!last) return;
    cancelRecording();
    runId.current += 1;
    await removeAnswer(last.id);
    if (last.kind === "photo") await removeSessionPhoto(last.id);
    setAll(answersRef.current.slice(0, -1));
    void askNext();
  };

  const handleChoice = (choice: MoreChoice) => {
    if (!question) return;
    void saveAndContinue({ id: newId(), key: question.key, unit: question.unit, kind: "choice", ask: question.ask, skipped: false, choice, takenAt: Date.now() });
  };

  const handleSkipPhoto = () => {
    if (!question) return;
    void saveAndContinue({ id: newId(), key: question.key, unit: question.unit, kind: "photo", ask: question.ask, skipped: true, takenAt: Date.now() });
  };

  const handlePhoto = async (file: File | undefined) => {
    if (!file || !question) return;
    setNotice(null);
    try {
      const jpeg = await reencodeToJpeg(file);
      const id = newId();
      const isKept = await keepSessionPhoto({ id, unit: question.unit ?? 0, blob: jpeg, takenAt: Date.now() });
      if (!isKept) throw new Error("This phone could not keep the photo. Tap Skip and take it later.");
      await saveAndContinue({ id, key: question.key, unit: question.unit, kind: "photo", ask: question.ask, skipped: false, takenAt: Date.now() });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "The photo could not be kept. Try again or tap Skip.");
    }
  };

  const handleDiscard = async () => {
    if (!window.confirm("Delete every answer and photo recorded here? This can't be undone.")) return;
    stopEverything();
    for (const answer of answersRef.current) if (answer.kind === "photo" && !answer.skipped) await removeSessionPhoto(answer.id);
    await clearInterview();
    setAll([]);
    setPhase("start");
  };

  const progress = interviewProgress(answers);
  const progressPills = (
    <div className="flex flex-wrap justify-center gap-1.5">
      {progress.units > 0 && <Pill tone="blue">{progress.units} unit{progress.units === 1 ? "" : "s"}</Pill>}
      {progress.recorded > 0 && <Pill tone="green">{progress.recorded} answer{progress.recorded === 1 ? "" : "s"} kept</Pill>}
      {progress.photos > 0 && <Pill tone="grey">{progress.photos} photo{progress.photos === 1 ? "" : "s"}</Pill>}
    </div>
  );
  const onlineNote = (isDone: boolean) => isOnline && answers.length > 0 && !isDone ? (
    <Note tone="info">
      You have signal. <a href={CATCH_UP_HREF} className="font-semibold underline underline-offset-2">Fill in the report now</a> from what you recorded.
    </Note>
  ) : null;
  const alert = notice ? <p role="alert" className="rounded-card border border-danger-border bg-danger-tint p-3 text-body-md text-danger">{notice}</p> : null;
  const badge = <Pill tone="amber"><WifiOff aria-hidden="true" className="mr-1 size-3.5" />{isOnline ? "Offline mode" : "No signal"}</Pill>;

  if (phase === "start" || phase === "done") {
    const isDone = phase === "done" || (isLoaded && answers.length > 0 && nextQuestion(answers) === null);
    return (
      <Screen>
        <ScreenHeader title={OFFLINE_TITLE} badge={badge} back={{ href: "/technical-reports", label: "Back to reports" }} />
        <div className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-5 py-6 text-center">
          <Orb state="idle" size="sm" />
          <h2 className="text-[22px] font-semibold leading-[30px] tracking-tight">
            {isDone ? "All answers are on this phone" : answers.length > 0 ? "Carry on where you left off" : "No signal? Keep going"}
          </h2>
          <p className="text-body-md text-ink-2">
            {isDone
              ? `Once you have signal, open ${ASSISTANT_NAME} and it fills in the report from your answers for you to check.`
              : `${ASSISTANT_NAME} asks each question out loud and records your answer. When you go quiet, it moves on. Your answers and photos stay on this phone until you have signal.`}
          </p>
          {progressPills}
          {onlineNote(isDone)}
          {alert}
          {!isDone && (
            <ul className="flex w-full flex-col gap-2 text-left text-body-md">
              <li className="rounded-card border border-hairline bg-surface p-3">Stop talking for about two seconds to finish an answer.</li>
              <li className="rounded-card border border-hairline bg-surface p-3">Say numbers slowly. Nothing is filled in until you check it.</li>
            </ul>
          )}
        </div>
        <footer className="flex shrink-0 flex-col gap-2 border-t border-hairline bg-surface p-3">
          {!isDone && <Button type="button" variant="primary" className="h-14 text-body-lg" disabled={!isLoaded} onClick={() => void handleStart()}>{answers.length > 0 ? "Continue" : "Start"}</Button>}
          {isDone && isOnline && <a href={CATCH_UP_HREF} className="inline-flex h-14 items-center justify-center rounded-control bg-action text-body-lg font-semibold text-white hover:bg-action-hover">Fill in the report</a>}
          {answers.length > 0 && <Button type="button" className="h-12" onClick={() => void handleDiscard()}>Delete these answers</Button>}
        </footer>
      </Screen>
    );
  }

  const status = phase === "asking" ? `${ASSISTANT_NAME} is asking…` : phase === "recording" ? "Recording. Go quiet to finish." : phase === "photo" ? "Take a photo, or skip it." : "Choose one.";
  return (
    <Screen tone="blue">
      <ScreenHeader title={question?.unit !== null && question?.unit !== undefined ? `Unit ${question.unit + 1}` : OFFLINE_TITLE} badge={badge} back={{ onClick: handlePause, label: "Pause" }} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-5 text-center">
        <Orb state={phase === "recording" ? "listening" : phase === "asking" ? "speaking" : "idle"} size="lg" level={level} />
        <p role="status" aria-live="polite" className="text-body-md text-ink-2">{isSaving ? "Keeping your answer…" : status}</p>
        {question && <p className="text-[22px] font-semibold leading-[30px] tracking-tight">{question.ask}</p>}
        {progressPills}
        {alert}
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-hairline bg-surface p-3">
        {phase === "recording" && (
          <>
            <Button type="button" variant="primary" className="h-14 flex-1 text-body-lg" onClick={() => finishRef.current(false)}><Check className="size-5" />Done</Button>
            <Button type="button" className="h-14" onClick={() => finishRef.current(true)}><SkipForward className="size-5" />Skip</Button>
          </>
        )}
        {phase === "photo" && (
          <>
            <input ref={photoInput} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { void handlePhoto(event.target.files?.[0]); event.target.value = ""; }} />
            <Button type="button" variant="primary" className="h-14 flex-1 text-body-lg" onClick={() => photoInput.current?.click()}><Camera className="size-5" />Take photo</Button>
            <Button type="button" className="h-14" onClick={handleSkipPhoto}><SkipForward className="size-5" />Skip</Button>
          </>
        )}
        {phase === "choice" && (
          <>
            <Button type="button" variant="primary" className="h-14 flex-1 text-body-lg" onClick={() => handleChoice("unit")}><Plus className="size-5" />Another unit</Button>
            <Button type="button" className="h-14 flex-1 text-body-lg" onClick={() => handleChoice("finish")}><CircleStop className="size-5" />Finish</Button>
          </>
        )}
        <div className="flex w-full justify-center gap-2">
          <Button type="button" className="h-11" disabled={phase === "asking"} onClick={() => void askNext()}><RotateCcw className="size-4" />Ask again</Button>
          <Button type="button" className="h-11" disabled={answers.length === 0} onClick={() => void handleUndo()}><Undo2 className="size-4" />Back</Button>
          <Button type="button" className="h-11" onClick={handlePause}>Pause</Button>
        </div>
      </footer>
    </Screen>
  );
}
