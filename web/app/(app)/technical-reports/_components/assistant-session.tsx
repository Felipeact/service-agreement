"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ASSISTANT_AWAKE_REPLY, ASSISTANT_GREETING, ASSISTANT_MAX_TURN_CHARS, ASSISTANT_NAME, ASSISTANT_RESUME_GREETING, ASSISTANT_STANDBY_REPLY, applyNameplate, heardWakePhrase, isEcho, isStandbyRequest, isNameplateRequest, isPhotoRequest, type AssistantDraft, type AssistantTurn, type Nameplate } from "@/domain/technical-reports/assistant";
import { LIMITS } from "@/domain/technical-reports";
import { fingerprint, writeDraft } from "@/lib/offline-draft";
import { clearSession, isWorthResuming, loadSession, saveSession, type SavedSession } from "@/lib/assistant-session-store";
import { keepSessionPhoto, listSessionPhotos } from "@/lib/session-photos";
import type { AssistantSpeechState, AssistantStartState, AssistantTurnState, NameplateState } from "../_actions/assistant";
import { STREAM_SAMPLE_RATE, floatToPcm16, makeChunker, parseStreamMessage, streamUrl } from "./assistant-stream";
import type { EditorValues } from "./report-editor";

const NOTICE_KEY = "sp-assistant-notice";
/** About 100 ms of audio at the rate the speech service wants. */
const CHUNK_SAMPLES = STREAM_SAMPLE_RATE / 10;

type Phase = "idle" | "notice" | "connecting" | "listening" | "thinking" | "speaking" | "ended";

type Props = {
  /** The empty report the editor starts from; the assistant's draft is laid over it when the technician opens the editor. */
  blank: EditorValues;
  start: () => Promise<AssistantStartState>;
  turn: (input: { draft: AssistantDraft; turns: AssistantTurn[] }) => Promise<AssistantTurnState>;
  speak: (text: string) => Promise<AssistantSpeechState>;
  /** Gives back the seconds of the session that were not used. */
  end: (unusedSeconds: number) => Promise<void>;
  readPlate: (input: { mime: "image/jpeg"; base64: string }) => Promise<NameplateState>;
};

const PHASE_TEXT: Record<Phase, string> = {
  idle: "Ready",
  notice: "Ready",
  connecting: "Connecting…",
  listening: "Listening",
  thinking: "Thinking…",
  speaking: "Speaking. Talk to interrupt.",
  ended: "Session ended",
};

const RESULT_TEXT = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" } as const;

function draftFrom(blank: EditorValues): AssistantDraft {
  return { kind: blank.kind, clientName: "", siteAddress: "", summary: "", description: "", recommended: "", units: [] };
}

/** The assistant's draft laid over the empty report, in the shape the editor takes. */
function toEditorValues(blank: EditorValues, draft: AssistantDraft, needsUnit: boolean): EditorValues {
  const units = draft.units.length === 0 && needsUnit ? [{ tag: "", type: "", model: "", serial: "", items: [] }] : draft.units;
  return {
    ...blank,
    kind: draft.kind,
    clientName: draft.clientName,
    siteAddress: draft.siteAddress,
    summary: draft.summary,
    description: draft.description,
    recommended: draft.recommended,
    units: units.map((unit) => ({ id: null, tag: unit.tag, type: unit.type, model: unit.model, serial: unit.serial, assetId: null, items: unit.items.map((item) => ({ description: item.description, result: item.result, note: item.note })) })),
  };
}

/**
 * A spoken conversation with the field assistant. The phone streams the microphone to the speech service, each finished sentence goes to
 * the assistant, and its answer is spoken back and written into a draft on screen. Nothing is saved or sent: the technician opens the
 * draft in the editor, checks it, and saves it themselves.
 */
export function AssistantSession({ blank, start, turn, speak, readPlate, end }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [lines, setLines] = useState<AssistantTurn[]>([]);
  const [draft, setDraft] = useState<AssistantDraft>(() => draftFrom(blank));
  const [isHandsFull, setIsHandsFull] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [plate, setPlate] = useState<Nameplate | null>(null);
  const [isStandby, setIsStandby] = useState(false);
  const [resumable, setResumable] = useState<SavedSession | null>(null);
  const [remainingMinutes, setRemainingMinutes] = useState<number | null>(null);
  const [keptUnits, setKeptUnits] = useState<number[]>([]);

  const draftRef = useRef(draft);
  const turnsRef = useRef<AssistantTurn[]>([]);
  const phaseRef = useRef<Phase>("idle");
  const lastReply = useRef("");
  const queue = useRef<Promise<void>>(Promise.resolve());
  const socket = useRef<WebSocket | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const stopSpeech = useRef<(() => void) | null>(null);
  const timer = useRef<number | null>(null);
  const isOver = useRef(false);
  const camera = useRef<MediaStream | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const readPlateRef = useRef<() => Promise<string>>(async () => "");
  const isStandbyRef = useRef(false);
  const grantedSeconds = useRef(0);
  const startedAt = useRef(0);
  const keepPhotoRef = useRef<() => Promise<string>>(async () => "");

  const goTo = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const addLine = (line: AssistantTurn) => {
    turnsRef.current = [...turnsRef.current, line];
    setLines(turnsRef.current);
  };

  const handleStopSpeaking = () => {
    audio.current?.pause();
    audio.current = null;
    stopSpeech.current?.();
    stopSpeech.current = null;
  };

  const stopCamera = () => {
    camera.current?.getTracks().forEach((track) => track.stop());
    camera.current = null;
    setIsCameraOn(false);
  };

  const teardown = () => {
    isOver.current = true;
    if (grantedSeconds.current > 0) {
      // The part of the session that was not used goes back to today's time.
      const used = Math.ceil((Date.now() - startedAt.current) / 1000);
      const unused = Math.max(0, grantedSeconds.current - used);
      grantedSeconds.current = 0;
      void end(unused).catch(() => undefined);
    }
    stopCamera();
    if (timer.current) window.clearTimeout(timer.current);
    handleStopSpeaking();
    const open = socket.current;
    if (open && open.readyState === WebSocket.OPEN) open.send(JSON.stringify({ type: "Terminate" }));
    open?.close();
    socket.current = null;
    mic.current?.getTracks().forEach((track) => track.stop());
    mic.current = null;
    void context.current?.close().catch(() => undefined);
    context.current = null;
  };

  useEffect(() => teardown, []); // eslint-disable-line react-hooks/exhaustive-deps -- only on leaving the page

  const sayAloud = async (text: string) => {
    lastReply.current = text;
    const outcome = await speak(text).catch(() => ({ success: false, message: "The voice is not available right now. The words are on screen." }) as AssistantSpeechState);
    if (isOver.current) return;
    if (!outcome.success) {
      setNotice(outcome.message);
      goTo("listening");
      return;
    }
    const player = new Audio(`data:${outcome.mime};base64,${outcome.audio}`);
    audio.current = player;
    goTo("speaking");
    await new Promise<void>((resolve) => {
      stopSpeech.current = resolve;
      player.onended = () => resolve();
      player.onerror = () => resolve();
      player.play().catch(() => resolve());
    });
    if (audio.current === player) audio.current = null;
    if (!isOver.current && phaseRef.current === "speaking") goTo("listening");
  };

  const setStandby = (value: boolean) => {
    isStandbyRef.current = value;
    setIsStandby(value);
  };

  const handleHeard = async (heardText: string) => {
    if (isOver.current) return;
    let text = heardText;
    if (isStandbyRef.current) {
      // Standing by, nothing is written down or sent to the assistant except what follows its name.
      const wake = heardWakePhrase(text);
      if (!wake.woke) return;
      setStandby(false);
      if (wake.rest === "") {
        addLine({ role: "assistant", text: ASSISTANT_AWAKE_REPLY });
        await sayAloud(ASSISTANT_AWAKE_REPLY);
        return;
      }
      text = wake.rest;
    } else if (isStandbyRequest(text)) {
      handleStopSpeaking();
      setStandby(true);
      addLine({ role: "assistant", text: ASSISTANT_STANDBY_REPLY });
      await sayAloud(ASSISTANT_STANDBY_REPLY);
      return;
    }
    handleStopSpeaking();
    addLine({ role: "technician", text: text.slice(0, ASSISTANT_MAX_TURN_CHARS) });
    if (isPhotoRequest(text) && !isNameplateRequest(text)) {
      goTo("thinking");
      const said = await keepPhotoRef.current();
      if (isOver.current) return;
      addLine({ role: "assistant", text: said });
      await sayAloud(said);
      return;
    }
    if (isNameplateRequest(text)) {
      goTo("thinking");
      const said = await readPlateRef.current();
      if (isOver.current) return;
      addLine({ role: "assistant", text: said });
      await sayAloud(said);
      return;
    }
    goTo("thinking");
    const outcome = await turn({ draft: draftRef.current, turns: turnsRef.current }).catch(() => ({ success: false, message: "The assistant could not answer just now." }) as AssistantTurnState);
    if (isOver.current) return;
    if (!outcome.success) {
      setNotice(outcome.message);
      goTo("listening");
      return;
    }
    setNotice(null);
    draftRef.current = outcome.draft;
    setDraft(outcome.draft);
    addLine({ role: "assistant", text: outcome.reply });
    await sayAloud(outcome.reply);
  };

  const handleBegin = async () => {
    setNotice(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
      setNotice("This browser can't run the assistant. You can write the report by hand instead.");
      return;
    }
    goTo("connecting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    } catch {
      goTo("idle");
      setNotice("Allow the microphone in your browser settings to talk to the assistant, or write the report by hand.");
      return;
    }
    const started = await start().catch(() => ({ success: false, message: "The assistant is not available right now. You can write the report by hand." }) as AssistantStartState);
    if (!started.success) {
      stream.getTracks().forEach((track) => track.stop());
      goTo("idle");
      setNotice(started.message);
      return;
    }
    isOver.current = false;
    grantedSeconds.current = started.maxSessionSeconds;
    startedAt.current = Date.now();
    setRemainingMinutes(Math.floor(started.remainingSeconds / 60));
    setStandby(false);
    mic.current = stream;
    try {
      const ctx = new AudioContext();
      context.current = ctx;
      await ctx.audioWorklet.addModule("/assistant-mic-worklet.js");
      const ws = new WebSocket(streamUrl(started.token));
      socket.current = ws;
      const send = makeChunker(CHUNK_SAMPLES, (chunk) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(chunk.buffer as ArrayBuffer);
      });
      const tap = new AudioWorkletNode(ctx, "mic-tap");
      tap.port.onmessage = (event: MessageEvent<Float32Array>) => send(floatToPcm16(event.data, ctx.sampleRate));
      const silent = ctx.createGain();
      silent.gain.value = 0;
      ctx.createMediaStreamSource(stream).connect(tap).connect(silent).connect(ctx.destination);
      ws.onmessage = (message) => {
        const event = parseStreamMessage(message.data);
        if (!event) return;
        if (event.type === "begin") {
          const greeting = turnsRef.current.length > 0 ? ASSISTANT_RESUME_GREETING : ASSISTANT_GREETING;
          addLine({ role: "assistant", text: greeting });
          void sayAloud(greeting);
        } else if (event.type === "speech_started") {
          if (phaseRef.current === "speaking") handleStopSpeaking();
        } else if (event.type === "turn") {
          if (!event.isEnd) setHeard(event.text);
          else if (event.text !== "") {
            setHeard("");
            // The assistant's own voice can come back through the microphone; that is not the technician talking.
            if (phaseRef.current === "speaking" && isEcho(event.text, lastReply.current)) return;
            queue.current = queue.current.then(() => handleHeard(event.text));
          }
        } else if (event.type === "error") {
          setNotice("The connection had a problem. End the session and start again if it stays quiet.");
        }
      };
      ws.onclose = () => {
        if (!isOver.current) {
          teardown();
          goTo("ended");
          setNotice("The connection closed. What was recorded so far is below.");
        }
      };
      timer.current = window.setTimeout(() => { teardown(); goTo("ended"); }, started.maxSessionSeconds * 1000);
    } catch {
      teardown();
      goTo("idle");
      setNotice("The assistant could not start on this phone. You can write the report by hand.");
    }
  };

  /** Turns the phone camera on. It stays off until the technician asks, and nothing is recorded: only a single picture is ever taken. */
  const handleCameraOn = async () => {
    if (camera.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setNotice("This browser can't use the camera. Say the model and serial instead.");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      camera.current = stream;
      setIsCameraOn(true);
      return true;
    } catch {
      setNotice("Allow the camera in your browser settings to read nameplates, or say the model and serial.");
      return false;
    }
  };

  // The picture on screen follows the camera stream once its element exists.
  useEffect(() => {
    if (isCameraOn && video.current && camera.current) {
      video.current.srcObject = camera.current;
      void video.current.play().catch(() => undefined);
    }
  }, [isCameraOn, isHandsFull]);

  /** Takes one still from the camera, sends it once to be read, and puts the proposal on screen for the technician to confirm. */
  const readFromCamera = async (): Promise<string> => {
    if (!(await handleCameraOn())) return "I can't use the camera. Say the model and serial and I'll note them.";
    await new Promise((resolve) => setTimeout(resolve, 600));
    const frame = video.current;
    if (!frame || frame.videoWidth === 0) return "The camera isn't ready yet. Try again in a moment.";
    const scale = Math.min(1, 1280 / frame.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(frame.videoWidth * scale);
    canvas.height = Math.round(frame.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL("image/jpeg", 0.7).split(",")[1] ?? "";
    setIsReading(true);
    const outcome = await readPlate({ mime: "image/jpeg", base64 }).catch(() => ({ success: false, message: "Reading the plate isn't available right now. Say the model and serial instead." }) as NameplateState);
    setIsReading(false);
    if (!outcome.success) return outcome.message;
    setPlate({ make: outcome.make, model: outcome.model, serial: outcome.serial });
    return "Here's what I read. Check it, then tap Use these.";
  };
  useEffect(() => { readPlateRef.current = readFromCamera; });

  // Photos kept earlier and not yet added to a report are still on this phone.
  useEffect(() => {
    void listSessionPhotos().then((photos) => setKeptUnits(photos.map((photo) => photo.unit)));
  }, []);

  /** Keeps one picture for the unit being worked on. It stays on this phone until the report is saved and the photo is added to it. */
  const keepPhoto = async (): Promise<string> => {
    if (!(await handleCameraOn())) return "I can't use the camera, so I can't keep a photo.";
    await new Promise((resolve) => setTimeout(resolve, 600));
    const frame = video.current;
    if (!frame || frame.videoWidth === 0) return "The camera isn't ready yet. Try again in a moment.";
    const unit = Math.max(0, draftRef.current.units.length - 1);
    if (keptUnits.filter((kept) => kept === unit).length >= LIMITS.photosPerUnit) return `This unit already has ${LIMITS.photosPerUnit} photos.`;
    const scale = Math.min(1, 2000 / Math.max(frame.videoWidth, frame.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(frame.videoWidth * scale);
    canvas.height = Math.round(frame.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) return "That photo didn't come out. Try again.";
    const isKept = await keepSessionPhoto({ id: crypto.randomUUID(), unit, blob, takenAt: Date.now() });
    if (!isKept) return "This phone has no room to keep the photo.";
    setKeptUnits((current) => [...current, unit]);
    return "Photo kept.";
  };
  useEffect(() => { keepPhotoRef.current = keepPhoto; });

  const handleKeepPhoto = async () => {
    const said = await keepPhoto();
    setNotice(said === "Photo kept." ? null : said);
  };

  const handleReadPlate = async () => {
    const said = await readFromCamera();
    addLine({ role: "assistant", text: said });
    if (plate === null && !said.startsWith("Here's")) setNotice(said);
  };

  const handleUsePlate = () => {
    if (!plate) return;
    const next = applyNameplate(draftRef.current, plate);
    draftRef.current = next;
    setDraft(next);
    setPlate(null);
  };

  // The conversation and draft are kept on the phone as they grow, so a dropped signal or a reload does not lose the job.
  useEffect(() => {
    // Browser storage can only be read after hydration, so the saved session arrives in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResumable(((saved) => (saved && isWorthResuming(saved) ? saved : null))(loadSession(window.localStorage, Date.now())));
  }, []);
  useEffect(() => {
    if (lines.some((line) => line.role === "technician")) saveSession(window.localStorage, draft, lines, Date.now());
  }, [draft, lines]);

  const handleResume = () => {
    if (!resumable) return;
    draftRef.current = resumable.draft;
    setDraft(resumable.draft);
    turnsRef.current = resumable.turns;
    setLines(resumable.turns);
    setResumable(null);
    handleStart();
  };

  const handleDiscardSaved = () => {
    clearSession(window.localStorage);
    setResumable(null);
  };

  const handleStart = () => {
    if (window.localStorage.getItem(NOTICE_KEY) === "yes") void handleBegin();
    else goTo("notice");
  };

  const handleAcceptNotice = () => {
    window.localStorage.setItem(NOTICE_KEY, "yes");
    void handleBegin();
  };

  const handleEnd = () => {
    teardown();
    goTo("ended");
  };

  const handleOpenEditor = () => {
    const values = toEditorValues(blank, draft, keptUnits.length > 0);
    const isKept = writeDraft(window.localStorage, null, values, fingerprint(blank), Date.now());
    if (!isKept) return setNotice("This phone could not keep the draft. Nothing was lost on screen; try again.");
    clearSession(window.localStorage);
    router.push("/technical-reports/new");
  };

  const lastAssistantLine = [...lines].reverse().find((line) => line.role === "assistant")?.text ?? "";
  const isLive = phase === "connecting" || phase === "listening" || phase === "thinking" || phase === "speaking";
  const hasDraft = JSON.stringify(draft) !== JSON.stringify(draftFrom(blank));

  const plateSheet = plate && (
    <div className="flex flex-col gap-3 rounded-card border border-action-glow bg-surface p-4 shadow-md" role="dialog" aria-label="Nameplate read">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">I read the nameplate</h2>
        <span className="rounded-full border border-pill-in-progress-border bg-pill-in-progress px-2.5 py-0.5 text-[12px] font-semibold text-pill-in-progress-ink">Proposed</span>
      </div>
      {([["Make", plate.make], ["Model", plate.model], ["Serial", plate.serial]] as const).map(([label, value]) => (
        <div key={label} className={`flex min-h-11 items-center justify-between gap-2 rounded-control border px-3 text-[14px] ${value ? "border-hairline bg-ground" : "border-attention-fg/30 bg-attention-bg"}`}>
          <span className="text-ink-2">{label}</span>
          <span className={value ? "font-semibold" : "text-[13px] text-attention-fg"}>{value || "Couldn't read it. Say it or retake."}</span>
        </div>
      ))}
      <p className="text-[12px] text-ink-2">Nothing is saved until you tap Use these. A field I can&apos;t read stays empty. I never guess.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="primary" size="lg" onClick={handleUsePlate}>Use these</Button>
        <Button type="button" size="lg" onClick={() => { setPlate(null); void handleReadPlate(); }}>Retake</Button>
        <Button type="button" size="lg" onClick={() => setPlate(null)}>Dismiss</Button>
      </div>
    </div>
  );

  const cameraButtons = isLive && (
    <div className="flex flex-col gap-2 sm:flex-row">
      {!isCameraOn && <Button type="button" size="lg" onClick={() => void handleCameraOn()}>Camera on</Button>}
      {isCameraOn && <Button type="button" variant="primary" size="lg" disabled={isReading} onClick={() => void handleReadPlate()}>{isReading ? "Reading…" : "Read the nameplate"}</Button>}
      {isCameraOn && <Button type="button" size="lg" onClick={() => void handleKeepPhoto()}>Keep photo</Button>}
      {isCameraOn && <Button type="button" size="lg" onClick={stopCamera}>Camera off</Button>}
    </div>
  );

  if (isHandsFull && isLive) {
    return (
      <div className="flex min-h-[70svh] flex-col items-center justify-between gap-4 rounded-panel border border-hairline bg-surface p-4 text-center" aria-label="Hands full">
        <div className="flex w-full items-center justify-between gap-2">
          <Button type="button" size="lg" onClick={() => setIsHandsFull(false)}>Back to camera view</Button>
          <span className="inline-flex items-center gap-2 rounded-full border border-danger-border bg-danger-tint px-3 py-1 text-[12px] font-semibold text-danger"><span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-danger" />Mic{isCameraOn ? " and camera" : ""} on</span>
        </div>
        {isCameraOn && <video ref={video} muted playsInline className="h-28 w-20 self-end rounded-card border-2 border-surface bg-night object-cover shadow-md" aria-label="What the assistant can see" />}
        <div className="flex flex-col items-center gap-4">
          <div aria-hidden="true" className={`grid size-40 place-items-center rounded-full bg-[radial-gradient(circle_at_34%_26%,var(--color-action-glow),var(--color-action)_52%,var(--color-action-press))] shadow-[0_0_0_10px_var(--color-action-tint),0_0_0_11px_#bfdbfe] ${phase === "speaking" ? "animate-pulse" : ""} ${phase === "thinking" ? "scale-95 transition-transform" : ""}`}>
            <span className="size-10 rounded-full bg-surface/90" />
          </div>
          <p role="status" aria-live="polite" className="text-[14px] text-ink-2">{isStandby ? `Standing by. Say Hey ${ASSISTANT_NAME}.` : PHASE_TEXT[phase]}</p>
          {heard !== "" && <p className="text-[14px] italic text-ink-2">{heard}</p>}
          {lastAssistantLine && <p className="max-w-sm text-[20px] font-semibold leading-7">{lastAssistantLine}</p>}
          {notice && <p role="alert" className="text-[13px] font-medium text-danger">{notice}</p>}
        </div>
        <div className="flex w-full flex-col gap-2">
          {plateSheet}
          {cameraButtons}
          <Button type="button" size="lg" onClick={handleEnd}>End session</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4" aria-label="Assistant status">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className={`size-3 rounded-full ${isLive ? "animate-pulse bg-danger" : "bg-ink-2/40"}`} />
          <p role="status" aria-live="polite" className="text-[15px] font-semibold">{isLive ? `Microphone on · ${isStandby ? `Standing by. Say Hey ${ASSISTANT_NAME}.` : PHASE_TEXT[phase]}${remainingMinutes !== null ? ` · ${remainingMinutes} min left after this` : ""}` : PHASE_TEXT[phase]}</p>
        </div>
        {phase === "idle" && <p className="text-[14px] text-ink-2">Talk to the assistant like a coworker while you work. It writes a draft report as you go. You check and save it. Say &quot;Stand by&quot; to pause it, and &quot;Hey Pacts&quot; to wake it. It keeps listening while standing by, so the time still counts.</p>}
        {isLive && heard !== "" && <p className="text-[14px] italic text-ink-2">{heard}</p>}
        {notice && <p role="alert" className="text-[13px] font-medium text-danger">{notice}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          {phase === "idle" && <Button type="button" variant="primary" size="lg" onClick={handleStart}>Start talking</Button>}
          {isLive && <Button type="button" size="lg" onClick={() => setStandby(!isStandby)}>{isStandby ? "Wake up" : "Stand by"}</Button>}
          {isLive && <Button type="button" size="lg" onClick={() => setIsHandsFull(true)}>Hands full</Button>}
          {isLive && <Button type="button" size="lg" onClick={handleEnd}>End session</Button>}
          {phase === "ended" && <Button type="button" size="lg" onClick={handleStart}>Start again</Button>}
          {(hasDraft || keptUnits.length > 0) && !isLive && <Button type="button" variant="primary" size="lg" onClick={handleOpenEditor}>Open the draft in the editor</Button>}
        </div>
      </div>

      {isLive && isCameraOn && (
        <div className="relative overflow-hidden rounded-card border border-night-line bg-night" aria-label="Camera view">
          <video ref={video} muted playsInline className="aspect-[4/3] w-full object-cover" />
          <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-danger-border bg-danger-tint px-3 py-1 text-[12px] font-semibold text-danger"><span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-danger" />Camera on</span>
          <p className="absolute inset-x-3 bottom-3 rounded-control bg-night/80 px-3 py-2 text-[13px] text-surface">Say &quot;read the nameplate&quot; or &quot;take a photo&quot;. A picture is taken only when you ask. A nameplate picture isn&apos;t kept; a kept photo stays on this phone until you save the report.</p>
        </div>
      )}
      {cameraButtons}
      {keptUnits.length > 0 && <p className="text-[13px] text-ink-2" role="status">{keptUnits.length} photo{keptUnits.length === 1 ? "" : "s"} kept on this phone. They are added to the report after you save it in the editor.</p>}
      {plateSheet}

      {resumable && phase === "idle" && (
        <div className="flex flex-col gap-2 rounded-card border border-action-glow bg-action-tint p-4" role="region" aria-label="Resume your last session">
          <p className="text-[14px] font-semibold">You have a session you didn&apos;t finish</p>
          <p className="text-[13px] text-ink-2">It was kept on this phone. Resume to carry on with the same draft, or discard it.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="primary" size="lg" onClick={handleResume}>Resume</Button>
            <Button type="button" size="lg" onClick={handleDiscardSaved}>Discard</Button>
          </div>
        </div>
      )}

      {phase === "notice" && (
        <div className="flex flex-col gap-3 rounded-card border border-hairline bg-action-tint p-4" role="dialog" aria-label="Before you start">
          <p className="text-[14px] font-semibold">Before you start</p>
          <p className="text-[14px]">The assistant listens through your microphone while the session is on, and the dot above shows when it is. The camera stays off until you turn it on, and then only takes a picture when you ask it to read a nameplate. If people are nearby, tell them and get their agreement first. Your voice is turned into text and sent to the assistant; the sound itself is not kept.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="primary" size="lg" onClick={handleAcceptNotice}>Continue</Button>
            <Button type="button" size="lg" onClick={() => goTo("idle")}>Not now</Button>
          </div>
        </div>
      )}

      {lines.length > 0 && (
        <section className="flex flex-col gap-2 rounded-card border border-hairline bg-surface p-4" aria-label="Conversation">
          <h2 className="text-[13px] font-semibold text-ink-2">Conversation</h2>
          <ul className="flex flex-col gap-2">
            {lines.slice(-8).map((line, index) => (
              <li key={`${index}-${line.role}`} className={`text-[14px] ${line.role === "assistant" ? "text-ink-2" : "font-medium"}`}>
                <span className="text-[12px] font-semibold uppercase tracking-wide">{line.role === "assistant" ? "Assistant" : "You"}: </span>
                {line.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasDraft && (
        <section className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4" aria-label="Draft so far">
          <h2 className="text-[13px] font-semibold text-ink-2">Draft so far. Proposed, not saved.</h2>
          {draft.clientName && <p className="text-[14px]"><span className="font-semibold">Client: </span>{draft.clientName}</p>}
          {draft.siteAddress && <p className="text-[14px]"><span className="font-semibold">Site: </span>{draft.siteAddress}</p>}
          {draft.description && <p className="whitespace-pre-wrap text-[14px]">{draft.description}</p>}
          {draft.units.map((unit, index) => (
            <div key={`${unit.tag}-${index}`} className="flex flex-col gap-1 border-t border-hairline pt-2">
              <p className="text-[14px] font-semibold">{[unit.tag, unit.type].filter(Boolean).join(" · ")}</p>
              {(unit.model || unit.serial) && <p className="text-[13px] text-ink-2">{[unit.model && `Model ${unit.model}`, unit.serial && `Serial ${unit.serial}`].filter(Boolean).join(" · ")}</p>}
              <ul className="flex flex-col gap-1">
                {unit.items.map((item) => (
                  <li key={item.description} className="text-[14px]">{item.description}{item.result ? ` · ${RESULT_TEXT[item.result]}` : ""}{item.note ? ` · ${item.note}` : ""}</li>
                ))}
              </ul>
            </div>
          ))}
          {draft.recommended && <p className="whitespace-pre-wrap text-[14px]"><span className="font-semibold">Recommended: </span>{draft.recommended}</p>}
        </section>
      )}
    </div>
  );
}

