"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/ui/link-button";
import { CameraPanel, ChecklistRow, DiscardDialog, Dock, DockIcon, DockIcons, Note, Orb, PlateSheet, Pill, ProposedBlock, RecBadge, Screen, ScreenHeader, SessionMenu, Shutter } from "./assistant-views";
import { ASSISTANT_AWAKE_REPLY, ASSISTANT_GREETING, isBargeIn, ASSISTANT_MAX_TURN_CHARS, ASSISTANT_NAME, ASSISTANT_RESUME_GREETING, ASSISTANT_STANDBY_REPLY, applyNameplate, heardWakePhrase, isEcho, isStandbyRequest, isNameplateRequest, isPhotoRequest, type AssistantDraft, type AssistantTurn, type Nameplate } from "@/domain/technical-reports/assistant";
import { LIMITS } from "@/domain/technical-reports";
import { fingerprint, writeDraft } from "@/lib/offline-draft";
import { frameQuality } from "@/lib/frame-quality";
import { ASK_TO_GIVE_UP, ASK_TO_POINT, CAMERA_REFUSED, LOOK_EVERY_MS, afterLook, canRead, freshLook, askForOverview, isConfirmation, isRejection, newNeedsWork, newUnits, readBack, unitNeedingPlate, type LookOutcome } from "@/domain/technical-reports/camera-coach";
import { clearSession, isWorthResuming, loadSession, saveSession, type SavedSession } from "@/lib/assistant-session-store";
import { keepSessionPhoto, listSessionPhotos, removeSessionPhotos } from "@/lib/session-photos";
import { browserMicrophone, keepScreenOn, listMicrophones, loadMicrophoneChoice, saveMicrophoneChoice, sourceOfTrack } from "@/lib/capture-sources";
import { sourceName, type CaptureSource } from "@/domain/technical-reports/capture-source";
import type { AssistantSpeechState, AssistantStartState, AssistantTurnState, NameplateState, WriteUpState } from "../_actions/assistant";
import type { SaveReportPayload, SaveReportState } from "../_actions/save-report";
import type { ShelfState } from "../_actions/shelf";
import { conversationPayload } from "./conversation-draft";
import { STREAM_SAMPLE_RATE, makeChunker, makeResampler, parseStreamMessage, streamUrl } from "./assistant-stream";
import type { EditorValues } from "./report-editor";
import { GlassesHelp } from "./glasses-help";
import { GlassesStatus } from "./glasses-status";
import { MicrophonePicker } from "./microphone-picker";

const NOTICE_KEY = "sp-assistant-notice";
/** About 100 ms of audio at the rate the speech service wants. */
const CHUNK_SAMPLES = STREAM_SAMPLE_RATE / 10;

type Phase = "idle" | "notice" | "connecting" | "listening" | "thinking" | "speaking" | "ended";

type Props = {
  /** The empty report the editor starts from; the assistant's draft is laid over it when the technician opens the editor. */
  blank: EditorValues;
  /** Chosen on New report: the big-button hands-full screen opens as soon as the session is live. */
  isHandsFree?: boolean;
  start: () => Promise<AssistantStartState>;
  turn: (input: { draft: AssistantDraft; turns: AssistantTurn[] }) => Promise<AssistantTurnState>;
  speak: (text: string) => Promise<AssistantSpeechState>;
  /** Gives back the seconds of the session that were not used. */
  end: (unusedSeconds: number) => Promise<void>;
  readPlate: (input: { mime: "image/jpeg"; base64: string }) => Promise<NameplateState>;
  /** Saves the conversation as a draft report once it knows the client, and keeps it up to date as the talk goes on (SP-10). */
  save: (id: string | null, input: SaveReportPayload) => Promise<SaveReportState>;
  /** Deletes the draft report this conversation is saved as, when the technician discards it (SP-29). */
  discard: (id: string) => Promise<ShelfState>;
  /** Writes Summary, Description of work, Recommended work and each needs-work check's work needed from the whole conversation (SP-11). */
  writeUp?: (input: { draft: AssistantDraft; turns: AssistantTurn[] }) => Promise<WriteUpState>;
};

/** Where the write-up of the ended conversation stands. */
type WriteUpStatus = "idle" | "writing" | "done" | "failed";

/** How long the draft waits after the last change before it is saved again, so a burst of answers is one save. */
const SAVE_DELAY_MS = 1200;

/** Where the conversation's draft stands: not saved yet (no client), being saved, saved, or kept on the phone after a failed save. */
type SaveStatus = "local" | "saving" | "saved" | "failed";

/** A tenth of a second of silence (WAV), played on the starting tap so the phone lets the player speak later replies. */
const SILENCE = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";

const SAVE_STATUS_TEXT: Record<SaveStatus, string> = { local: "On this phone", saving: "Saving…", saved: "Saved as draft", failed: "On this phone" };

const PHASE_TEXT: Record<Phase, string> = {
  idle: "Ready",
  notice: "Ready",
  connecting: "Connecting…",
  listening: "Listening",
  thinking: "Thinking…",
  speaking: "Speaking. Talk to interrupt.",
  ended: "Session ended",
};

function draftFrom(blank: EditorValues): AssistantDraft {
  return { kind: blank.kind, clientName: "", siteAddress: "", summary: "", description: "", recommended: "", units: [] };
}

/** The loudness of a block of samples (root mean square), 0 to about 1. */
function rms(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return samples.length === 0 ? 0 : Math.sqrt(sum / samples.length);
}

/** After this many answers in a row fail, the screen says so plainly and points to typing instead. */
const FAILURES_BEFORE_FALLBACK = 2;
export const TYPING_HREF = "/technical-reports/new?by=typing";
/** The interview Pacts runs with no signal; the service worker keeps a copy of it on the phone. */
export const OFFLINE_INTERVIEW_HREF = "/field-reports-offline";

/** What the technician said, one line each, for when the assistant could not turn it into a draft: their words are never lost. */
export function spokenNotes(turns: AssistantTurn[]): string {
  return turns.filter((line) => line.role === "technician").map((line) => line.text.trim()).filter(Boolean).join("\n").slice(0, LIMITS.description);
}

/** The assistant's draft laid over the empty report, in the shape the editor takes. */
export function toEditorValues(blank: EditorValues, draft: AssistantDraft, needsUnit: boolean): EditorValues {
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
 * the assistant, and its answer is spoken back and written into a draft on screen. Once the assistant has the client's name the
 * conversation is saved as a draft report, which shows under Drafts and keeps updating (SP-10). Nothing is ever sent: the technician
 * opens the draft, checks it and sends it themselves.
 */
export function AssistantSession({ blank, isHandsFree = false, start, turn, speak, readPlate, end, save, discard, writeUp }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [lines, setLines] = useState<AssistantTurn[]>([]);
  const [draft, setDraft] = useState<AssistantDraft>(() => draftFrom(blank));
  const [isHandsFull, setIsHandsFull] = useState(isHandsFree);
  const [failures, setFailures] = useState(0);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [plate, setPlateState] = useState<Nameplate | null>(null);
  // The read waiting for a yes or a no, readable from callbacks queued earlier.
  const plateRef = useRef<Nameplate | null>(null);
  const setPlate = (value: Nameplate | null) => {
    plateRef.current = value;
    setPlateState(value);
  };
  // Looking by itself (SP-15): where the looking for the current unit stands, and whether a look is on its way.
  const look = useRef(freshLook());
  const isLooking = useRef(false);
  const askedCameraFor = useRef<string | null>(null);
  const [isStandby, setIsStandby] = useState(false);
  const [resumable, setResumable] = useState<SavedSession | null>(null);
  const [remainingMinutes, setRemainingMinutes] = useState<number | null>(null);
  const [keptUnits, setKeptUnits] = useState<number[]>([]);
  const [microphones, setMicrophones] = useState<CaptureSource[]>([]);
  const [micChoice, setMicChoice] = useState<string | null>(null);
  const [micInUse, setMicInUse] = useState<CaptureSource | null>(null);
  const [isFindingMic, setIsFindingMic] = useState(false);
  const [canKeepScreenOn, setCanKeepScreenOn] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("local");
  const [writeUpStatus, setWriteUpStatus] = useState<WriteUpStatus>("idle");
  // How many lines the last write-up read, so the same conversation is written up once, and again only after more talk.
  const writtenUpAt = useRef(0);
  const writeUpRun = useRef<Promise<void> | null>(null);
  // The draft report this conversation is saved as, and what was last saved there.
  const reportId = useRef<string | null>(null);
  const savedPayload = useRef("");
  const isSaving = useRef(false);
  const hasMoreToSave = useRef(false);
  // The photos taken in this conversation, by id: discarding it removes these and leaves any other photo waiting on the phone (SP-29).
  const photoIds = useRef<string[]>([]);
  // What a discard would take with it, read when the menu is tapped; null while not asking.
  const [discardAsk, setDiscardAsk] = useState<{ isSaved: boolean; photoCount: number } | null>(null);
  const [isDiscarding, setIsDiscarding] = useState(false);
  // Readable from saves and photos already on their way, so nothing is written back after a discard.
  const isDiscardingRef = useRef(false);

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
  const keepPhotoRef = useRef<(unit?: number) => Promise<string>>(async () => "");
  // How loud the technician is right now, 0 to 1, for the halo; null when not listening, so it plays its own rhythm.
  const voiceLevel = useRef<number | null>(null);
  const micSource = useRef<MediaStreamAudioSourceNode | null>(null);
  const micTap = useRef<AudioWorkletNode | null>(null);
  const releaseScreen = useRef<(() => void) | null>(null);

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
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    stopSpeech.current?.();
    stopSpeech.current = null;
  };

  /**
   * Phones only let a page play sound it started from a tap. Every reply after the first arrives seconds later, long after the tap,
   * so each new player was refused and the technician had to read. One player, unlocked here on the tap that starts the session, is
   * reused for every reply (and the phone's own voice is woken as a fallback). Call it from the tap, before anything is awaited.
   */
  const unlockVoice = () => {
    if (!audio.current && typeof Audio !== "undefined") audio.current = new Audio();
    const player = audio.current;
    try {
      if (player) {
        player.src = SILENCE;
        void Promise.resolve(player.play()).catch(() => undefined);
      }
      window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
    } catch {
      // A browser without a player or a voice: the replies stay on screen.
    }
  };

  /** The phone's own voice, for when the player is refused: the reply is still heard, in a plainer voice. */
  const speakWithPhone = (text: string) =>
    new Promise<boolean>((resolve) => {
      const voice = typeof window !== "undefined" ? window.speechSynthesis : undefined;
      if (!voice || typeof SpeechSynthesisUtterance === "undefined") return resolve(false);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => resolve(true);
      utterance.onerror = () => resolve(false);
      stopSpeech.current = () => resolve(true);
      voice.speak(utterance);
    });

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
    releaseScreen.current?.();
    releaseScreen.current = null;
    if (timer.current) window.clearTimeout(timer.current);
    handleStopSpeaking();
    const open = socket.current;
    if (open && open.readyState === WebSocket.OPEN) open.send(JSON.stringify({ type: "Terminate" }));
    open?.close();
    socket.current = null;
    mic.current?.getTracks().forEach((track) => track.stop());
    mic.current = null;
    micSource.current = null;
    micTap.current = null;
    setMicInUse(null);
    void context.current?.close().catch(() => undefined);
    context.current = null;
  };

  useEffect(() => teardown, []); // eslint-disable-line react-hooks/exhaustive-deps -- only on leaving the page

  const sayAloud = async (text: string) => {
    if (isOver.current) return;
    lastReply.current = text;
    const outcome = await speak(text).catch(() => ({ success: false, message: "The voice is not available right now. The words are on screen." }) as AssistantSpeechState);
    if (isOver.current) return;
    if (!outcome.success) {
      setNotice(outcome.message);
      goTo("listening");
      return;
    }
    // The same player every time, so the phone keeps the permission the starting tap gave it.
    if (!audio.current) audio.current = new Audio();
    const player = audio.current;
    player.src = `data:${outcome.mime};base64,${outcome.audio}`;
    goTo("speaking");
    const isPlayed = await new Promise<boolean>((resolve) => {
      stopSpeech.current = () => resolve(true);
      player.onended = () => resolve(true);
      player.onerror = () => resolve(false);
      try {
        Promise.resolve(player.play()).catch(() => resolve(false));
      } catch {
        resolve(false);
      }
    });
    if (!isPlayed && !isOver.current && phaseRef.current === "speaking") await speakWithPhone(text);
    stopSpeech.current = null;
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
    // A nameplate read is waiting: a spoken yes keeps it, a no drops it and Pacts looks again (SP-15).
    if (plateRef.current && isConfirmation(text)) {
      const kept = await applyReadPlate();
      const said = kept ? "Saved, with a photo of the nameplate." : "Saved.";
      addLine({ role: "assistant", text: said });
      await sayAloud(said);
      return;
    }
    if (plateRef.current && isRejection(text)) {
      setPlate(null);
      look.current = freshLook(look.current.unitKey);
      const said = "OK, I'll look again. Hold the camera steady on the nameplate.";
      addLine({ role: "assistant", text: said });
      await sayAloud(said);
      return;
    }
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
      setFailures((count) => count + 1);
      setNotice(`${outcome.message} Keep talking: everything you say is kept, and you can type the report from it.`);
      goTo("listening");
      return;
    }
    setFailures(0);
    setNotice(null);
    const before = draftRef.current;
    draftRef.current = outcome.draft;
    setDraft(outcome.draft);
    addLine({ role: "assistant", text: outcome.reply });
    await sayAloud(outcome.reply);
    // A unit just started gets an overview photo, the way a technician shoots a unit before working on it (SP-18).
    const started = camera.current ? newUnits(before, outcome.draft).slice(-1) : [];
    for (const entry of started) {
      if (isOver.current || !camera.current) return;
      const ask = askForOverview(entry.name);
      addLine({ role: "assistant", text: ask });
      await sayAloud(ask);
      await new Promise((resolve) => window.setTimeout(resolve, 2500));
      if (isOver.current) return;
      const said = await keepPhotoRef.current(entry.unit);
      addLine({ role: "assistant", text: said === "Photo kept." ? `Photo of ${entry.name} kept.` : said });
      if (said !== "Photo kept.") await sayAloud(said);
    }
    // A problem just found gets a photo, taken by Pacts once the technician has had a moment to point the camera at it (SP-15).
    const found = camera.current ? newNeedsWork(before, outcome.draft).slice(0, 2) : [];
    for (const entry of found) {
      if (isOver.current || !camera.current) return;
      const ask = `Show me the ${entry.item.toLowerCase()}, I'll take a photo.`;
      addLine({ role: "assistant", text: ask });
      await sayAloud(ask);
      await new Promise((resolve) => window.setTimeout(resolve, 2500));
      if (isOver.current) return;
      const said = await keepPhotoRef.current(entry.unit);
      addLine({ role: "assistant", text: said === "Photo kept." ? `Photo of the ${entry.item.toLowerCase()} kept.` : said });
      if (said !== "Photo kept.") await sayAloud(said);
    }
  };

  /**
   * The glasses or headset went away mid-session (taken off, out of range, flat battery): carry on with the phone's own microphone so
   * the conversation is not lost, and say so.
   */
  const handleMicLost = async () => {
    if (isOver.current || !context.current || !micTap.current) return;
    try {
      const stream = await browserMicrophone(navigator.mediaDevices, null).open(() => void handleMicLost());
      if (isOver.current || !context.current || !micTap.current) return stream.getTracks().forEach((track) => track.stop());
      micSource.current?.disconnect();
      mic.current?.getTracks().forEach((track) => track.stop());
      mic.current = stream;
      const source = context.current.createMediaStreamSource(stream);
      source.connect(micTap.current);
      micSource.current = source;
      setMicInUse(sourceOfTrack(stream.getAudioTracks()[0], null));
      setNotice("Your glasses or headset disconnected. Listening through the phone now.");
    } catch {
      setNotice("The microphone disconnected. End the session and start again; what was said so far is kept.");
    }
  };

  const handleBegin = async () => {
    unlockVoice();
    setNotice(null);
    // With no signal the live assistant cannot hear or answer, so the offline interview takes over (SP-8).
    if (!navigator.onLine) {
      // A full page load on purpose: offline, only the service worker's saved copy of the page can answer, not a client navigation.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(OFFLINE_INTERVIEW_HREF);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
      setNotice("This browser can't run the assistant. You can write the report by hand instead.");
      return;
    }
    goTo("connecting");
    let stream: MediaStream;
    try {
      stream = await browserMicrophone(navigator.mediaDevices, micChoice).open(() => void handleMicLost());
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
    setMicInUse(sourceOfTrack(stream.getAudioTracks()[0], micChoice));
    void listMicrophones(navigator.mediaDevices).then(setMicrophones);
    const screen = keepScreenOn(navigator as unknown as Parameters<typeof keepScreenOn>[0], document);
    releaseScreen.current = screen.release;
    setCanKeepScreenOn(screen.isSupported);
    try {
      const ctx = new AudioContext();
      context.current = ctx;
      await ctx.audioWorklet.addModule("/assistant-mic-worklet.js");
      const ws = new WebSocket(streamUrl(started.token));
      socket.current = ws;
      const send = makeChunker(CHUNK_SAMPLES, (chunk) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(chunk.buffer as ArrayBuffer);
      });
      const resample = makeResampler(ctx.sampleRate);
      const tap = new AudioWorkletNode(ctx, "mic-tap");
      micTap.current = tap;
      tap.port.onmessage = (event: MessageEvent<Float32Array>) => {
        send(resample(event.data));
        voiceLevel.current = phaseRef.current === "listening" && !isStandbyRef.current ? Math.min(1, rms(event.data) * 6) : null;
      };
      const silent = ctx.createGain();
      silent.gain.value = 0;
      const source = ctx.createMediaStreamSource(stream);
      micSource.current = source;
      source.connect(tap).connect(silent).connect(ctx.destination);
      ws.onmessage = (message) => {
        const event = parseStreamMessage(message.data);
        if (!event) return;
        if (event.type === "begin") {
          const greeting = turnsRef.current.length > 0 ? ASSISTANT_RESUME_GREETING : ASSISTANT_GREETING;
          addLine({ role: "assistant", text: greeting });
          void sayAloud(greeting);
        } else if (event.type === "turn") {
          // The technician talks over the assistant: it stops. Only real words do this, never its own voice coming back through the
          // microphone or a noise on site, which used to cut every reply after the first one short.
          if (phaseRef.current === "speaking" && isBargeIn(event.text, lastReply.current)) handleStopSpeaking();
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

  // The microphone picked last time on this phone, and the ones the browser can name now.
  useEffect(() => {
    // Browser storage and devices can only be read after hydration, so they arrive in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMicChoice(loadMicrophoneChoice(window.localStorage));
    setCanKeepScreenOn("wakeLock" in navigator);
    void listMicrophones(navigator.mediaDevices).then(setMicrophones);
    const handleDeviceChange = () => void listMicrophones(navigator.mediaDevices).then(setMicrophones);
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
  }, []);

  const handleMicChoice = (id: string | null) => {
    setMicChoice(id);
    saveMicrophoneChoice(window.localStorage, id);
  };

  /** Asks for the microphone once so the browser names paired glasses and headsets, then lets it go straight away. */
  const handleFindMicrophones = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setNotice("This browser can't list microphones. The phone's own microphone is used.");
    setIsFindingMic(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      const found = await listMicrophones(navigator.mediaDevices);
      setMicrophones(found);
      setNotice(found.length > 1 ? null : "Only the phone's microphone was found. Pair the glasses in the phone's Bluetooth settings, then try again.");
    } catch {
      setNotice("Allow the microphone in your browser settings to find your glasses.");
    } finally {
      setIsFindingMic(false);
    }
  };

  /** Turns the phone camera on. In Talk and show it turns on by itself at the start (SP-18). Nothing is recorded: only single pictures are ever taken. */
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

  const handleCameraOnRef = useRef(handleCameraOn);
  useEffect(() => { handleCameraOnRef.current = handleCameraOn; });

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
  const keepPhoto = async (forUnit?: number): Promise<string> => {
    if (!(await handleCameraOn())) return "I can't use the camera, so I can't keep a photo.";
    await new Promise((resolve) => setTimeout(resolve, 600));
    const frame = video.current;
    if (!frame || frame.videoWidth === 0) return "The camera isn't ready yet. Try again in a moment.";
    const unit = forUnit ?? Math.max(0, draftRef.current.units.length - 1);
    if (keptUnits.filter((kept) => kept === unit).length >= LIMITS.photosPerUnit) return `This unit already has ${LIMITS.photosPerUnit} photos.`;
    const scale = Math.min(1, 2000 / Math.max(frame.videoWidth, frame.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(frame.videoWidth * scale);
    canvas.height = Math.round(frame.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) return "That photo didn't come out. Try again.";
    if (isDiscardingRef.current) return "";
    const id = crypto.randomUUID();
    photoIds.current = [...photoIds.current, id];
    const isKept = await keepSessionPhoto({ id, unit, blob, takenAt: Date.now() });
    if (!isKept) {
      photoIds.current = photoIds.current.filter((kept) => kept !== id);
      return "This phone has no room to keep the photo.";
    }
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

  /**
   * Lays the waiting read over the unit being worked on, and keeps a photo of the nameplate for that unit while the camera is still on
   * it (SP-18), as a technician would. True when the photo was kept.
   */
  const applyReadPlate = async (): Promise<boolean> => {
    const read = plateRef.current;
    if (!read) return false;
    const unit = Math.max(0, draftRef.current.units.length - 1);
    const next = applyNameplate(draftRef.current, read);
    draftRef.current = next;
    setDraft(next);
    setPlate(null);
    if (!camera.current) return false;
    return (await keepPhotoRef.current(unit)) === "Photo kept.";
  };
  const handleUsePlate = () => void applyReadPlate();

  /**
   * One look by itself (SP-15): a small grey copy of the frame is checked on the phone first, so a dark or blurry frame is never sent.
   * A sharp one is read; what was read is said back for a yes or a no. A run of misses makes Pacts ask to point the camera.
   */
  const lookOnce = async () => {
    const wanted = unitNeedingPlate(draftRef.current);
    const frame = video.current;
    if (!wanted || !camera.current || !frame || frame.videoWidth === 0 || plateRef.current || isLooking.current || isOver.current || isStandbyRef.current) return;
    if (look.current.unitKey !== wanted.key) look.current = freshLook(wanted.key);
    if (!canRead(look.current) || phaseRef.current !== "listening") return;
    isLooking.current = true;
    try {
      const small = document.createElement("canvas");
      small.width = 160;
      small.height = Math.max(3, Math.round((frame.videoHeight / frame.videoWidth) * 160));
      const context2d = small.getContext("2d", { willReadFrequently: true });
      context2d?.drawImage(frame, 0, 0, small.width, small.height);
      const pixels = context2d?.getImageData(0, 0, small.width, small.height).data;
      let outcome: LookOutcome = "unusable";
      let read: Nameplate | null = null;
      if (pixels && frameQuality(pixels, small.width, small.height).isUsable) {
        const scale = Math.min(1, 1280 / frame.videoWidth);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(frame.videoWidth * scale);
        canvas.height = Math.round(frame.videoHeight * scale);
        canvas.getContext("2d")?.drawImage(frame, 0, 0, canvas.width, canvas.height);
        const base64 = canvas.toDataURL("image/jpeg", 0.7).split(",")[1] ?? "";
        const result = await readPlate({ mime: "image/jpeg", base64 }).catch(() => ({ success: false, message: "" }) as NameplateState);
        if (result.success) read = { make: result.make, model: result.model, serial: result.serial };
        outcome = result.success ? "read" : "unreadable";
      }
      if (isOver.current) return;
      const next = afterLook(look.current, outcome, Date.now());
      look.current = next.state;
      if (read) {
        setPlate(read);
        const said = readBack(read);
        addLine({ role: "assistant", text: said });
        await sayAloud(said);
      } else if (next.action !== "none") {
        const said = next.action === "ask_to_point" ? ASK_TO_POINT : ASK_TO_GIVE_UP;
        setNotice(said);
        addLine({ role: "assistant", text: said });
        await sayAloud(said);
      }
    } finally {
      isLooking.current = false;
    }
  };
  const lookRef = useRef(lookOnce);
  useEffect(() => { lookRef.current = lookOnce; });

  // While the camera is on and a nameplate is wanted, Pacts looks every few seconds by itself.
  useEffect(() => {
    if (!isCameraOn || isStandby || plate) return;
    const timer = window.setInterval(() => void lookRef.current(), LOOK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [isCameraOn, isStandby, plate]);

  // Talk and show: Pacts turns the camera on itself as the conversation starts (SP-18), and again for each unit that still needs its
  // nameplate if it was off. Refused, it says so once at the start and once per unit after that.
  const wantedKey = unitNeedingPlate(draft)?.key ?? "start";
  const isSessionLive = phase === "listening" || phase === "thinking" || phase === "speaking";
  useEffect(() => {
    if (isHandsFree || !isSessionLive || camera.current || askedCameraFor.current === wantedKey) return;
    askedCameraFor.current = wantedKey;
    void handleCameraOnRef.current().then((isOn) => {
      if (isOn || isOver.current) return;
      addLine({ role: "assistant", text: CAMERA_REFUSED });
      void sayAloud(CAMERA_REFUSED);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per unit that needs its nameplate
  }, [wantedKey, isSessionLive, isHandsFree]);

  // The conversation and draft are kept on the phone as they grow, so a dropped signal or a reload does not lose the job.
  useEffect(() => {
    // Browser storage can only be read after hydration, so the saved session arrives in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResumable(((saved) => (saved && isWorthResuming(saved) ? saved : null))(loadSession(window.localStorage, Date.now())));
  }, []);
  useEffect(() => {
    if (isDiscardingRef.current) return;
    if (lines.some((line) => line.role === "technician")) saveSession(window.localStorage, draft, lines, Date.now(), reportId.current, photoIds.current);
  }, [draft, lines, saveStatus, keptUnits]);

  /**
   * Saves the conversation as a draft report, or updates the one it already is. One save at a time: a change that comes in meanwhile
   * is saved right after. With no signal the save fails quietly; the conversation is still kept on the phone and the next change tries again.
   */
  const persistDraft = async (): Promise<boolean> => {
    if (isDiscardingRef.current) return false;
    const payload = conversationPayload(toEditorValues(blank, draftRef.current, false));
    if (!payload) return false;
    const text = JSON.stringify(payload);
    if (text === savedPayload.current && reportId.current) return true;
    if (isSaving.current) {
      hasMoreToSave.current = true;
      return false;
    }
    isSaving.current = true;
    setSaveStatus("saving");
    let isSaved = false;
    try {
      const outcome = await save(reportId.current, payload);
      if (outcome.success) {
        reportId.current = outcome.id;
        savedPayload.current = text;
        isSaved = true;
      }
    } catch {
      // No signal: kept on the phone, saved with the next change or when the draft is opened.
    }
    isSaving.current = false;
    setSaveStatus(isSaved ? "saved" : "failed");
    if (hasMoreToSave.current) {
      hasMoreToSave.current = false;
      return persistDraft();
    }
    return isSaved;
  };
  const persistRef = useRef(persistDraft);
  useEffect(() => {
    persistRef.current = persistDraft;
  });

  useEffect(() => {
    if (!lines.some((line) => line.role === "technician")) return;
    const timer = window.setTimeout(() => void persistRef.current(), SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, lines]);

  /**
   * Once the conversation ends, the whole of it is written up into the report's Summary, Description of work, Recommended work and the
   * work needed on each needs-work check (SP-11). The new draft is saved like any other change. A failure keeps the running draft.
   */
  const runWriteUp = () => {
    const turns = turnsRef.current;
    if (!writeUp || writtenUpAt.current === turns.length || !turns.some((line) => line.role === "technician")) return writeUpRun.current ?? Promise.resolve();
    writtenUpAt.current = turns.length;
    setWriteUpStatus("writing");
    const run = (async () => {
      try {
        const outcome = await writeUp({ draft: draftRef.current, turns });
        if (outcome.success) {
          draftRef.current = outcome.draft;
          setDraft(outcome.draft);
          setWriteUpStatus("done");
        } else setWriteUpStatus("failed");
      } catch {
        setWriteUpStatus("failed");
      }
    })();
    writeUpRun.current = run;
    return run;
  };
  const runWriteUpRef = useRef(runWriteUp);
  useEffect(() => {
    runWriteUpRef.current = runWriteUp;
  });
  useEffect(() => {
    if (phase === "ended") void runWriteUpRef.current();
  }, [phase]);

  const handleResume = () => {
    if (!resumable) return;
    draftRef.current = resumable.draft;
    setDraft(resumable.draft);
    reportId.current = resumable.reportId ?? null;
    photoIds.current = resumable.photoIds ?? [];
    if (resumable.reportId) setSaveStatus("saved");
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

  /**
   * Throws the live conversation away (SP-29): the session ends, the draft report it was saved as is deleted, and what the phone kept of
   * it goes. The delete comes first; if it fails nothing is cleared, so the technician still has everything on the ended screen.
   */
  const handleDiscard = async () => {
    if (isDiscardingRef.current) return;
    isDiscardingRef.current = true;
    setIsDiscarding(true);
    teardown();
    // A save already on its way finishes first, or it would create the draft after the discard.
    for (let waited = 0; isSaving.current && waited < 100; waited += 1) await new Promise((resolve) => window.setTimeout(resolve, 100));
    let problem: string | null = isSaving.current ? "The draft is still being saved." : null;
    if (!problem && reportId.current) {
      const outcome = await discard(reportId.current).catch(() => ({ success: false, message: "The draft could not be deleted. Check your signal." }) as ShelfState);
      if (!outcome.success) problem = outcome.message;
    }
    if (problem) {
      isDiscardingRef.current = false;
      setIsDiscarding(false);
      setDiscardAsk(null);
      setNotice(`${problem} Nothing was discarded. You can delete the draft from Reports.`);
      goTo("ended");
      return;
    }
    clearSession(window.localStorage);
    await removeSessionPhotos(photoIds.current);
    router.push("/technical-reports");
  };

  const handleOpenEditor = async (withSpokenNotes = false) => {
    // The write-up may still be on its way: wait for it, so the editor opens on the full summary and description.
    await runWriteUp();
    const base = withSpokenNotes && draft.description === "" ? { ...draft, description: spokenNotes(lines) } : draft;
    // Saved as a draft report: save the last words, then open that report. It is the same draft the Reports list shows.
    if (base === draft && (reportId.current || conversationPayload(toEditorValues(blank, draft, false)))) {
      // A save already on its way finishes first, so the report is never created twice.
      for (let waited = 0; isSaving.current && waited < 100; waited += 1) await new Promise((resolve) => window.setTimeout(resolve, 100));
      const isSaved = await persistDraft();
      if (isSaved && reportId.current) {
        clearSession(window.localStorage);
        router.push(`/technical-reports/${reportId.current}`);
        return;
      }
      if (reportId.current) return setNotice("The last changes could not be saved. Your conversation is kept on this phone; try again when you have signal.");
    }
    const values = toEditorValues(blank, base, keptUnits.length > 0);
    const isKept = writeDraft(window.localStorage, null, values, fingerprint(blank), Date.now());
    if (!isKept) return setNotice("This phone could not keep the draft. Nothing was lost on screen; try again.");
    clearSession(window.localStorage);
    router.push(TYPING_HREF);
  };

  const lastAssistantLine = [...lines].reverse().find((line) => line.role === "assistant")?.text ?? "";
  const lastTechnicianLine = [...lines].reverse().find((line) => line.role === "technician")?.text ?? "";
  const isLive = phase === "connecting" || phase === "listening" || phase === "thinking" || phase === "speaking";
  const hasDraft = JSON.stringify(draft) !== JSON.stringify(draftFrom(blank));
  const hasSpoken = lines.some((line) => line.role === "technician");
  const isStruggling = failures >= FAILURES_BEFORE_FALLBACK;
  const fallback = isStruggling ? (
    <div role="alert" className="flex flex-col gap-2 rounded-card border border-pill-sent-border bg-pill-sent p-3 text-body-md text-pill-sent-ink">
      <p className="font-semibold">{ASSISTANT_NAME} can&apos;t answer right now.</p>
      <p>What you said is kept. End the session to type the report from your words, or keep talking and try again.</p>
    </div>
  ) : null;

  const orbState = isStandby ? "standby" : phase === "listening" || phase === "thinking" || phase === "speaking" ? phase : "idle";
  const rec = <RecBadge isCameraOn={isCameraOn} />;
  const unit = draft.units[draft.units.length - 1];
  const unitLabel = unit ? [unit.tag || unit.type, draft.clientName].filter(Boolean).join(", ") : draft.clientName;
  const statusText = isStandby ? `Standing by. Say Hey ${ASSISTANT_NAME}.` : PHASE_TEXT[phase];
  const answered = draft.units.flatMap((item) => item.items);
  const counts = { done: answered.filter((item) => item.result === "done").length, needsWork: answered.filter((item) => item.result === "needs_work").length, open: answered.filter((item) => !item.result).length };
  const micPill = micInUse ? <Pill tone={micInUse.kind === "phone" ? "grey" : "blue"}>{sourceName(micInUse)}</Pill> : null;
  const standbyButton = <DockIcon label={isStandby ? "Wake up" : "Stand by"} onClick={() => setStandby(!isStandby)}>{DockIcons.mute}</DockIcon>;
  const sheet = plate ? <PlateSheet plate={plate} onUse={handleUsePlate} onRetake={() => { setPlate(null); void handleReadPlate(); }} onDismiss={() => setPlate(null)} /> : undefined;
  // Not while connecting: the session is still being set up then, and there is nothing to discard yet.
  const menu = isSessionLive ? <SessionMenu onDiscard={() => setDiscardAsk({ isSaved: reportId.current !== null, photoCount: photoIds.current.length })} /> : undefined;
  const overlay = (
    <>
      {sheet}
      <DiscardDialog open={discardAsk !== null} isSaved={discardAsk?.isSaved ?? false} photoCount={discardAsk?.photoCount ?? 0} isDiscarding={isDiscarding} onConfirm={() => void handleDiscard()} onKeep={() => { if (!isDiscarding) setDiscardAsk(null); }} />
    </>
  );
  const alert = isStruggling ? fallback : notice ? <p role="alert" className="text-body-md font-medium text-danger">{notice}</p> : null;

  // Hands full: the ball, what was said, and three big buttons, on night (SP-21 mockup). For when the technician cannot touch the phone.
  if (isHandsFull && isLive) {
    return (
      <Screen overlay={overlay} tone="night">
        <ScreenHeader title={ASSISTANT_NAME} back={{ onClick: () => setIsHandsFull(false), label: "Back to camera view" }} badge={rec} menu={menu} />
        {isCameraOn && <video ref={video} muted playsInline className="absolute right-3 top-[68px] z-[5] h-[106px] w-20 rounded-card border-2 border-white/20 bg-night object-cover shadow-md" aria-label="What the assistant can see" />}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-6 text-center">
          <Orb state={orbState} size="lg" level={voiceLevel} />
          <p role="status" aria-live="polite" className="pt-2 text-body-md font-semibold text-white/75">{statusText}{remainingMinutes !== null ? ` · ${remainingMinutes} min left after this` : ""}</p>
          {micPill}
          {heard !== "" ? <p className="text-[20px] leading-7 text-white/85 italic">{heard}</p> : lastTechnicianLine ? <p className="text-[20px] leading-7"><span className="sr-only">You said: </span>&ldquo;{lastTechnicianLine}&rdquo;</p> : null}
          {lastAssistantLine && <p className="text-[17px] leading-6 text-white/75">{lastAssistantLine}</p>}
          {alert}
          <div className="flex flex-wrap justify-center gap-1.5">
            {counts.done > 0 && <Pill tone="green">{counts.done} done</Pill>}
            {counts.needsWork > 0 && <Pill tone="amber">{counts.needsWork} needs work</Pill>}
            {keptUnits.length > 0 && <Pill tone="blue">{keptUnits.length} photo{keptUnits.length === 1 ? "" : "s"}</Pill>}
          </div>
          <p className="text-label-sm text-white/60">{canKeepScreenOn ? "Keep this app open. The screen stays on, so the phone can go in your pocket." : "Keep this app open and the screen on, or I stop listening."}</p>
        </div>
        <footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 pt-2 pb-6">
          <button type="button" aria-label="Camera view" onClick={() => setIsHandsFull(false)} className="grid size-[60px] place-items-center justify-self-start rounded-full bg-white/12 text-white transition-transform active:scale-95 motion-reduce:transition-none"><Camera aria-hidden="true" className="size-6" /></button>
          <button type="button" aria-label={isStandby ? "Wake up" : "Stand by"} aria-pressed={isStandby} onClick={() => setStandby(!isStandby)} className="grid size-[84px] place-items-center rounded-full bg-white text-ink transition-transform active:scale-95 motion-reduce:transition-none">
            {isStandby ? <Play aria-hidden="true" className="size-8 fill-current" /> : <Pause aria-hidden="true" className="size-8 fill-current" />}
          </button>
          <button type="button" onClick={handleEnd} className="min-h-[60px] justify-self-end rounded-full bg-white/12 px-5 text-body-md font-semibold text-white transition-transform active:scale-95 motion-reduce:transition-none">Done</button>
        </footer>
      </Screen>
    );
  }

  // Live: the camera on top, what the assistant is saying, and the checklist as it fills in.
  if (isLive) {
    return (
      <Screen overlay={overlay}>
        <ScreenHeader title={unitLabel || "Field assistant"} badge={remainingMinutes !== null ? <Pill tone="grey">{remainingMinutes} min left after this</Pill> : undefined} menu={menu} />
        <CameraPanel videoRef={video} isOn={isCameraOn} isReading={isReading} onReadPlate={() => void handleReadPlate()} rec={rec} />
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-2.5">
          <div className="flex items-start gap-2.5 rounded-card border border-pill-in-progress-border bg-action-tint px-3 py-2.5 text-body-md leading-5">
            <Orb state={orbState} size="xs" level={voiceLevel} />
            <div className="min-w-0 flex-1">
              <p role="status" aria-live="polite" className="text-label-sm text-ink-2">{ASSISTANT_NAME} · {statusText}</p>
              {micPill && <div className="mt-1">{micPill}</div>}
              {heard !== "" ? <p className="italic text-ink-2">{heard}</p> : <p>{lastAssistantLine || "Connecting…"}</p>}
            </div>
          </div>
          {lastTechnicianLine && heard === "" && <p className="self-end rounded-card bg-board px-3 py-2 text-body-md text-ink-nav"><span className="sr-only">You said: </span>{lastTechnicianLine}</p>}
          {alert}
          {unit && unit.items.length > 0 && <ul className="flex flex-col gap-2" aria-label="Checks so far">{unit.items.map((item) => <ChecklistRow key={item.description} item={item} />)}</ul>}
          {unit && unit.items.length === 0 && <p className="text-body-md text-ink-2">Tell me what you checked and I will list it here.</p>}
          {keptUnits.length > 0 && <p className="text-label-sm text-ink-2">{keptUnits.length} photo{keptUnits.length === 1 ? "" : "s"} kept on this phone. They are added after you save the report.</p>}
        </div>
        <Dock>
          {standbyButton}
          <Shutter label={isCameraOn ? "Keep a photo" : "Camera on"} disabled={isReading} onClick={() => void (isCameraOn ? handleKeepPhoto() : handleCameraOn())} />
          <DockIcon label="Hands full mode" onClick={() => setIsHandsFull(true)}>{DockIcons.hand}</DockIcon>
          {isCameraOn && <DockIcon label="Camera off" onClick={stopCamera}><Camera className="size-5 opacity-50" /></DockIcon>}
          <Button type="button" className="h-12" onClick={handleEnd}>End session</Button>
        </Dock>
      </Screen>
    );
  }

  // Ended: what the assistant wrote down, to check in the editor.
  if (phase === "ended") {
    const hasSerialGap = draft.units.some((item) => item.serial === "");
    return (
      <Screen>
        <ScreenHeader title="Session ended" back={{ href: "/technical-reports" }} badge={hasDraft ? <Pill tone="blue">Draft</Pill> : undefined} />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {(hasDraft || keptUnits.length > 0) ? (
            <div className="flex flex-col gap-2.5 rounded-card bg-surface ring-1 ring-ink/5 p-4" aria-label="Draft so far">
              <div className="flex items-center justify-between gap-2"><p className="font-semibold">{draft.clientName || "No client yet"}</p><Pill tone={saveStatus === "saved" ? "green" : "grey"}>{SAVE_STATUS_TEXT[saveStatus]}</Pill></div>
              {draft.siteAddress && <p className="text-body-md text-ink-2">{draft.siteAddress}</p>}
              {draft.units.map((item, index) => (
                <div key={`${item.tag}-${index}`} className="rounded-card border border-hairline p-3">
                  <p className="text-body-md font-semibold">{[item.tag, item.type].filter(Boolean).join(", ") || `Unit ${index + 1}`}</p>
                  {(item.model || item.serial) && <p className="text-label-sm text-ink-2">{[item.model, item.serial && `Serial ${item.serial}`].filter(Boolean).join(" · ")}</p>}
                </div>
              ))}
              <div className="flex flex-wrap gap-1.5">
                <Pill tone="green">{counts.done} checks done</Pill>
                {counts.needsWork > 0 && <Pill tone="amber">{counts.needsWork} needs work</Pill>}
                {counts.open > 0 && <Pill tone="grey">{counts.open} not answered</Pill>}
                {keptUnits.length > 0 && <Pill tone="blue">{keptUnits.length} photo{keptUnits.length === 1 ? "" : "s"}</Pill>}
              </div>
              {writeUpStatus === "writing" && <Note tone="info">{ASSISTANT_NAME} is writing the summary, the description of work and the recommended work from your conversation…</Note>}
              {writeUpStatus === "failed" && <Note tone="warn">The write-up didn&apos;t work this time. Your words are kept; write the summary in the editor.</Note>}
              {draft.summary && <p className="text-body-md font-semibold">{draft.summary}</p>}
              {draft.description && <p className="whitespace-pre-wrap text-body-md">{draft.description}</p>}
              {draft.recommended && <p className="whitespace-pre-wrap text-body-md"><span className="font-semibold">Recommended: </span>{draft.recommended}</p>}
            </div>
          ) : hasSpoken ? (
            <div className="flex flex-col gap-1 rounded-card bg-surface ring-1 ring-ink/5 p-4">
              <p className="font-semibold">No draft yet, but your words are kept</p>
              <p className="text-body-md text-ink-2">{ASSISTANT_NAME} couldn&apos;t turn them into a draft. Type the report and what you said goes into the description, ready to tidy.</p>
            </div>
          ) : <p className="text-body-md text-ink-2">Nothing was written down this time.</p>}
          <ProposedBlock>Everything here is a proposal. Check each answer in the editor. Nothing is final until you save, and a finished report is locked.</ProposedBlock>
          {hasDraft && hasSerialGap && <Note tone="warn">A serial number is empty. Add it in the editor, or keep talking and read the nameplate.</Note>}
          {alert}
          {lines.length > 0 && (
            <details open={!hasDraft} className="rounded-card border border-hairline p-3 text-body-md">
              <summary className="min-h-6 cursor-pointer font-semibold">What was said</summary>
              <ul className="mt-2 flex flex-col gap-1.5">{lines.slice(-12).map((line, index) => <li key={`${index}-${line.role}`} className={line.role === "assistant" ? "text-ink-2" : "font-medium"}><span className="font-semibold">{line.role === "assistant" ? ASSISTANT_NAME : "You"}: </span>{line.text}</li>)}</ul>
            </details>
          )}
        </div>
        <Dock>
          <div className="flex w-full flex-col gap-2">
            {(hasDraft || keptUnits.length > 0)
              ? <Button type="button" variant="primary" size="lg" disabled={writeUpStatus === "writing"} onClick={() => void handleOpenEditor()}>{writeUpStatus === "writing" ? "Writing the report…" : saveStatus === "saved" ? "Open the draft" : "Open the draft in the editor"}</Button>
              : hasSpoken
                ? <Button type="button" variant="primary" size="lg" onClick={() => void handleOpenEditor(true)}>Type the report from what I said</Button>
                : <LinkButton href={TYPING_HREF} variant="primary" className="h-12">Type the report instead</LinkButton>}
            <Button type="button" size="lg" onClick={handleStart}>{hasSpoken ? "Keep talking" : "Try talking again"}</Button>
          </div>
        </Dock>
      </Screen>
    );
  }

  const chosenMic = microphones.find((source) => source.id === micChoice);

  // Before you start, as in the approved mockup: the orb, one line on what happens, and one big button. The microphone choice and the
  // glasses notes fold away (Me › Microphone and glasses has them too); the notice about people nearby stays in view.
  return (
    <Screen>
      <ScreenHeader title={isHandsFree ? "Hands free" : "Talk and show"} back={{ href: "/technical-reports", label: "Back to Reports" }} badge={<Pill tone="green">20 min a day</Pill>} />
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4">
        <div className="flex flex-col items-center gap-3 px-2 pt-4 pb-2 text-center">
          <Orb state="idle" size="md" />
          <h2 className="text-[22px] font-medium tracking-tight">Talk me through the job</h2>
          <p className="max-w-72 text-body-md text-ink-2">{isHandsFree ? `${ASSISTANT_NAME} asks one question at a time and fills the draft. Phone in your pocket works.` : `${ASSISTANT_NAME} asks one question at a time and fills the draft. The camera turns on so ${ASSISTANT_NAME} can read nameplates and keep photos by itself.`}</p>
          <p className="max-w-72 text-label-sm text-ink-2">Saved as a draft once {ASSISTANT_NAME} has the client&apos;s name. Never finished without you.</p>
        </div>
        <p role="status" aria-live="polite" className="sr-only">{PHASE_TEXT[phase]}</p>
        {resumable && phase === "idle" && (
          <div className="flex flex-col gap-2 rounded-card border border-action-glow bg-action-tint p-3" role="region" aria-label="Resume your last session">
            <p className="text-body-md font-semibold">You have a session you didn&apos;t finish</p>
            <p className="text-label-sm text-ink-2">{resumable.reportId ? "It is saved as a draft. Resume to carry on with it." : "It was kept on this phone. Resume to carry on with the same draft."}</p>
            <div className="flex gap-2"><Button type="button" variant="primary" size="lg" className="flex-1" onClick={handleResume}>Resume</Button><Button type="button" size="lg" className="flex-1" onClick={handleDiscardSaved}>Discard</Button></div>
          </div>
        )}
        {alert}
        {phase === "notice" && (
          <div className="flex flex-col gap-2 rounded-card border border-hairline bg-action-tint p-3" role="dialog" aria-label="Before you start">
            <p className="text-body-md font-semibold">Before you start</p>
            <p className="text-body-md">The assistant listens through your microphone while the session is on, and the red badge shows when it is. If people are nearby, tell them and get their agreement first.</p>
            <div className="flex gap-2"><Button type="button" variant="primary" size="lg" className="flex-1" onClick={handleAcceptNotice}>Continue</Button><Button type="button" size="lg" className="flex-1" onClick={() => goTo("idle")}>Not now</Button></div>
          </div>
        )}
        <GlassesStatus canHide microphoneInUse={micChoice} onUseGlasses={handleMicChoice} onChecked={() => void listMicrophones(navigator.mediaDevices).then(setMicrophones)} />
        <details className="rounded-card bg-surface ring-1 ring-ink/5 p-3">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-body-md font-semibold">Microphone and glasses{chosenMic && <span className="truncate text-label-sm font-medium text-ink-2">{sourceName(chosenMic)}</span>}</summary>
          <div className="mt-2 flex flex-col gap-3">
            <MicrophonePicker sources={microphones} value={micChoice} onChange={handleMicChoice} onFind={() => void handleFindMicrophones()} isFinding={isFindingMic} />
            <GlassesHelp canKeepScreenOn={canKeepScreenOn} />
          </div>
        </details>
        <Note tone="info">If people are nearby, tell them the microphone and camera can be on, and get their agreement first. Your voice is turned into text and sent to the assistant; the sound itself is not kept. Say &quot;Stand by&quot; to pause me and &quot;Hey {ASSISTANT_NAME}&quot; to wake me. While standing by I still listen, and the time still counts.</Note>
      </div>
      <Dock>
        <div className="flex w-full flex-col gap-2">
          <Button type="button" variant="primary" size="lg" className="h-14 w-full text-[17px]" disabled={phase === "notice"} onClick={handleStart}>{isHandsFree ? "Start hands free" : "Start talking"}</Button>
          {notice && <LinkButton href={TYPING_HREF} className="h-12">Type the report instead</LinkButton>}
        </div>
      </Dock>
    </Screen>
  );
}
