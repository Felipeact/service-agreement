"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { DictationState } from "../_actions/dictate";

/** A note longer than this stops by itself, inside the server's size limit. */
const MAX_SECONDS = 150;

type Props = {
  dictate: (form: FormData) => Promise<DictationState>;
  /** Receives the transcript. The editor adds it to the description for the technician to correct. */
  onText: (text: string) => void;
};

/** Record a spoken note, turn it into text, and hand it to the editor. Nothing is saved until the technician saves the report. */
export function DictationButton({ dictate, onText }: Props) {
  const [isRecording, setIsRecording] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isSending, startSending] = useTransition();
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
    recorder.current?.stream.getTracks().forEach((track) => track.stop());
  }, []);

  const handleStop = () => {
    if (timer.current) window.clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const handleStart = async () => {
    setMessage(null);
    if (!navigator.onLine) return setMessage("Dictation needs a connection. You can type now and dictate later.");
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return setMessage("This browser can't record. You can type instead.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setMessage("Allow the microphone in your browser settings to dictate, or type instead.");
    }
    const chunks: Blob[] = [];
    const media = new MediaRecorder(stream);
    recorder.current = media;
    media.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    media.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      const audio = new Blob(chunks, { type: media.mimeType || "audio/webm" });
      const form = new FormData();
      form.set("audio", audio, "dictation");
      startSending(async () => {
        const outcome = await dictate(form).catch(() => ({ success: false, message: "Dictation could not be sent. You can type instead." }) as DictationState);
        if (outcome.success) onText(outcome.text);
        else setMessage(outcome.message);
      });
    };
    media.start();
    setIsRecording(true);
    timer.current = window.setTimeout(handleStop, MAX_SECONDS * 1000);
  };

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" onClick={isRecording ? handleStop : handleStart} disabled={isSending} variant={isRecording ? "primary" : "secondary"} aria-pressed={isRecording} className="self-start">
        {isSending ? "Turning your voice into text…" : isRecording ? "Stop recording" : "Dictate"}
      </Button>
      {isRecording && <p role="status" className="text-body-md text-ink-2">Recording. Tap Stop when you are done.</p>}
      {message && <p role="status" className="text-body-md text-ink-2">{message}</p>}
    </div>
  );
}
