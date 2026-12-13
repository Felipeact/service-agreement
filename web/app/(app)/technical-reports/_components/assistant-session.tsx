"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ASSISTANT_GREETING, ASSISTANT_MAX_TURN_CHARS, isEcho, type AssistantDraft, type AssistantTurn } from "@/domain/technical-reports/assistant";
import { fingerprint, writeDraft } from "@/lib/offline-draft";
import type { AssistantSpeechState, AssistantStartState, AssistantTurnState } from "../_actions/assistant";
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
function toEditorValues(blank: EditorValues, draft: AssistantDraft): EditorValues {
  return {
    ...blank,
    kind: draft.kind,
    clientName: draft.clientName,
    siteAddress: draft.siteAddress,
    summary: draft.summary,
    description: draft.description,
    recommended: draft.recommended,
    units: draft.units.map((unit) => ({ id: null, tag: unit.tag, type: unit.type, model: unit.model, serial: unit.serial, assetId: null, items: unit.items.map((item) => ({ description: item.description, result: item.result, note: item.note })) })),
  };
}

/**
 * A spoken conversation with the field assistant. The phone streams the microphone to the speech service, each finished sentence goes to
 * the assistant, and its answer is spoken back and written into a draft on screen. Nothing is saved or sent: the technician opens the
 * draft in the editor, checks it, and saves it themselves.
 */
export function AssistantSession({ blank, start, turn, speak }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [lines, setLines] = useState<AssistantTurn[]>([]);
  const [draft, setDraft] = useState<AssistantDraft>(() => draftFrom(blank));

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

  const teardown = () => {
    isOver.current = true;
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

  const handleHeard = async (text: string) => {
    if (isOver.current) return;
    handleStopSpeaking();
    addLine({ role: "technician", text: text.slice(0, ASSISTANT_MAX_TURN_CHARS) });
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
          addLine({ role: "assistant", text: ASSISTANT_GREETING });
          void sayAloud(ASSISTANT_GREETING);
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
    const values = toEditorValues(blank, draft);
    const isKept = writeDraft(window.localStorage, null, values, fingerprint(blank), Date.now());
    if (!isKept) return setNotice("This phone could not keep the draft. Nothing was lost on screen; try again.");
    router.push("/technical-reports/new");
  };

  const isLive = phase === "connecting" || phase === "listening" || phase === "thinking" || phase === "speaking";
  const hasDraft = JSON.stringify(draft) !== JSON.stringify(draftFrom(blank));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4" aria-label="Assistant status">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className={`size-3 rounded-full ${isLive ? "animate-pulse bg-danger" : "bg-ink-2/40"}`} />
          <p role="status" aria-live="polite" className="text-[15px] font-semibold">{isLive ? `Microphone on · ${PHASE_TEXT[phase]}` : PHASE_TEXT[phase]}</p>
        </div>
        {phase === "idle" && <p className="text-[14px] text-ink-2">Talk to the assistant like a coworker while you work. It writes a draft report as you go. You check and save it.</p>}
        {isLive && heard !== "" && <p className="text-[14px] italic text-ink-2">{heard}</p>}
        {notice && <p role="alert" className="text-[13px] font-medium text-danger">{notice}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          {phase === "idle" && <Button type="button" variant="primary" size="lg" onClick={handleStart}>Start talking</Button>}
          {isLive && <Button type="button" size="lg" onClick={handleEnd}>End session</Button>}
          {phase === "ended" && <Button type="button" size="lg" onClick={handleStart}>Start again</Button>}
          {hasDraft && !isLive && <Button type="button" variant="primary" size="lg" onClick={handleOpenEditor}>Open the draft in the editor</Button>}
        </div>
      </div>

      {phase === "notice" && (
        <div className="flex flex-col gap-3 rounded-card border border-hairline bg-action-tint p-4" role="dialog" aria-label="Before you start">
          <p className="text-[14px] font-semibold">Before you start</p>
          <p className="text-[14px]">The assistant listens through your microphone while the session is on, and the dot above shows when it is. If people are nearby, tell them and get their agreement first. Your voice is turned into text and sent to the assistant; the sound itself is not kept.</p>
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

