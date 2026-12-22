import type { ReactNode, RefObject } from "react";
import Link from "next/link";
import { Camera, Check, ChevronLeft, Ellipsis, Eye, Hand, Info, Mic, MicOff, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { PactsBall, type BallState } from "./pacts-ball";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Modal } from "@/components/ui/modal";
import { ASSISTANT_NAME, type AssistantItem, type Nameplate } from "@/domain/technical-reports/assistant";

/**
 * The field assistant's look: one phone-width screen at a time, the way the new-report flow is drawn (docs/service_pacts_technical_reports/09).
 * These are presentational only. The session component owns the state and passes in what to show.
 */

/** The phone-width card every assistant screen sits in. `overlay` draws over it, for the nameplate sheet. */
export function Screen({ children, overlay, tone = "plain" }: { children: ReactNode; overlay?: ReactNode; tone?: "plain" | "night" }) {
  // The hands-full screen is night, so the ball glows (SP-21 mockup); every other screen stays white. On a phone the screen rises
  // from the bottom like a native full-screen view (globals.css, `.pacts-screen`).
  const ground = tone === "night" ? "pacts-night bg-[#0b0f19] text-white" : "bg-surface";
  return (
    // On a desktop it is a phone-sized panel; in the app on a phone or tablet it is the whole screen, with its own top bar (SP-10 mockup).
    <div className={`pacts-screen relative mx-auto flex h-[min(780px,calc(100svh-7rem))] min-h-[600px] w-full max-w-[420px] flex-col overflow-hidden rounded-panel border border-hairline shadow-md max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:h-auto max-lg:min-h-0 max-lg:max-w-none max-lg:rounded-none max-lg:border-0 max-lg:pt-[env(safe-area-inset-top)] max-lg:pb-[env(safe-area-inset-bottom)] max-lg:shadow-none ${ground}`}>
      {children}
      {overlay}
    </div>
  );
}

export function ScreenHeader({ title, badge, back, menu }: { title: string; badge?: ReactNode; menu?: ReactNode; back?: { href: string; label?: string } | { onClick: () => void; label: string } }) {
  const backClass = "grid size-11 shrink-0 place-items-center rounded-control text-ink hover:bg-board";
  return (
    <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-hairline px-2">
      {back && ("href" in back
        ? <Link href={back.href} aria-label={back.label ?? "Back to reports"} className={backClass}><ChevronLeft className="size-5" /></Link>
        : <button type="button" aria-label={back.label} onClick={back.onClick} className={backClass}><ChevronLeft className="size-5" /></button>)}
      <h1 className="min-w-0 flex-1 truncate px-1 text-body-lg font-semibold">{title}</h1>
      {badge}
      {menu}
    </header>
  );
}

/** The ⋯ menu of a live session (SP-10 mockup, SP-29). */
export function SessionMenu({ onDiscard }: { onDiscard: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="More" className="grid size-11 shrink-0 place-items-center rounded-control text-ink hover:bg-board"><Ellipsis aria-hidden="true" className="size-5" /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
        <DropdownMenuItem variant="destructive" onSelect={onDiscard} className="min-h-11 cursor-pointer gap-2.5 rounded-lg px-2.5 text-body-md font-medium"><Trash2 aria-hidden="true" className="size-4" />Discard this report</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Asks once before a live conversation is thrown away, and says what goes with it. */
export function DiscardDialog({ open, isSaved, photoCount, isDiscarding, onConfirm, onKeep }: { open: boolean; isSaved: boolean; photoCount: number; isDiscarding: boolean; onConfirm: () => void; onKeep: () => void }) {
  const photos = photoCount > 0 ? ` and ${photoCount === 1 ? "the photo" : `the ${photoCount} photos`} you took in it` : "";
  return (
    <Modal open={open} onClose={onKeep} title="Discard this report?">
      <p className="text-body-md text-ink-2">This ends the session and deletes the conversation{photos}.{isSaved ? " The draft saved in Reports is deleted too." : ""} You can&apos;t undo it.</p>
      <div className="mt-4 flex flex-col gap-2">
        <Button type="button" variant="danger" size="lg" disabled={isDiscarding} onClick={onConfirm}>{isDiscarding ? "Discarding…" : "Yes, discard it"}</Button>
        <Button type="button" size="lg" disabled={isDiscarding} onClick={onKeep}>Keep talking</Button>
      </div>
    </Modal>
  );
}

const BADGE = "inline-flex h-[22px] items-center whitespace-nowrap rounded-full border px-2.5 text-label-sm font-semibold";
export const Pill = ({ tone, children }: { tone: "blue" | "green" | "amber" | "grey" | "red"; children: ReactNode }) => {
  const tones = {
    blue: "border-pill-in-progress-border bg-pill-in-progress text-pill-in-progress-ink",
    green: "border-pill-completed-border bg-pill-completed text-pill-completed-ink",
    amber: "border-pill-sent-border bg-pill-sent text-pill-sent-ink",
    grey: "border-hairline bg-board text-ink-nav",
    red: "border-danger-border bg-danger-tint text-danger",
  } as const;
  return <span className={`${BADGE} ${tones[tone]}`}>{children}</span>;
};

/** The red badge that shows while the microphone or camera is on. */
export const RecBadge = ({ isCameraOn }: { isCameraOn: boolean }) => (
  <Pill tone="red"><span aria-hidden="true" className="mr-1.5 size-1.5 animate-pulse rounded-full bg-danger" />{isCameraOn ? "Mic and camera on" : "Mic on"}</Pill>
);

const ORB_LABEL = { standby: `${ASSISTANT_NAME} is standing by`, idle: `${ASSISTANT_NAME} is ready`, listening: `${ASSISTANT_NAME} is listening`, thinking: `${ASSISTANT_NAME} is thinking`, speaking: `${ASSISTANT_NAME} is speaking` } as const;

/**
 * Pacts' picture: the gradient ball (SP-21). It listens (swells with the technician's voice when `level` is given), thinks (turns
 * quickly), speaks (pulses with rings) and stands by (grey and still). `lg` for the hands-full screen, `sm` beside a heading, `xs`
 * inline with a status line.
 */
export function Orb({ state, size, level }: { state: BallState; size: "xs" | "sm" | "md" | "lg"; level?: RefObject<number | null> }) {
  const box = size === "lg" ? "size-56" : size === "md" ? "size-40" : size === "sm" ? "size-14" : "size-9";
  return <PactsBall state={state} level={level} label={ORB_LABEL[state]} className={`${box} ${size === "xs" || size === "sm" ? "is-small" : ""}`} />;
}

export function Tile({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-card bg-surface ring-1 ring-ink/5 p-3">
      <span className="mt-0.5 shrink-0 text-action">{icon}</span>
      <div><p className="text-body-md font-semibold">{title}</p><p className="text-label-sm text-ink-2">{text}</p></div>
    </div>
  );
}

export const TILE_ICONS = { listen: <Mic className="size-5" />, look: <Eye className="size-5" />, decide: <Check className="size-5" /> };

export function Note({ tone, children }: { tone: "info" | "warn"; children: ReactNode }) {
  const look = tone === "info" ? "border-pill-in-progress-border bg-pill-in-progress text-pill-in-progress-ink" : "border-pill-sent-border bg-pill-sent text-pill-sent-ink";
  return <div className={`flex gap-2.5 rounded-[10px] border p-3 text-body-md leading-[18px] ${look}`}><Info className="mt-px size-[18px] shrink-0" /><span>{children}</span></div>;
}

const RESULT: Record<string, { label: string; tone: "green" | "amber" | "grey" }> = {
  done: { label: "Done", tone: "green" },
  needs_work: { label: "Needs work", tone: "amber" },
  not_done: { label: "Not done", tone: "grey" },
  na: { label: "Not applicable", tone: "grey" },
};

/** One checklist item as the assistant has it so far. */
export function ChecklistRow({ item }: { item: AssistantItem }) {
  const result = item.result ? RESULT[item.result]! : { label: "Not yet", tone: "grey" as const };
  const dot = item.result === "done" ? "border-pill-completed-border bg-pill-completed text-pill-completed-ink" : item.result === "needs_work" ? "border-pill-sent-border bg-pill-sent text-pill-sent-ink" : "border-dashed border-field bg-surface";
  return (
    <li className="flex min-h-11 items-center gap-2.5 rounded-card bg-surface ring-1 ring-ink/5 px-3 text-body-md">
      <span aria-hidden="true" className={`grid size-[22px] shrink-0 place-items-center rounded-full border ${dot}`}>
        {item.result === "done" && <Check className="size-3" strokeWidth={3} />}
        {item.result === "needs_work" && <TriangleAlert className="size-3" strokeWidth={3} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col py-2">
        <span className="truncate">{item.description}</span>
        {item.result === "needs_work" && <span className="text-label-sm text-ink-2">{item.note.trim() !== "" ? item.note : "Work needed: not said yet"}</span>}
      </span>
      <Pill tone={result.tone}>{result.label}</Pill>
    </li>
  );
}

/** The camera area. It shows the live picture when the camera is on, and an honest "off" when it is not. The phone only looks when asked. */
export function CameraPanel({ videoRef, isOn, isReading, onReadPlate, rec }: { videoRef: RefObject<HTMLVideoElement | null>; isOn: boolean; isReading: boolean; onReadPlate: () => void; rec: ReactNode }) {
  return (
    <div className="relative h-[190px] shrink-0 overflow-hidden bg-[linear-gradient(160deg,var(--color-night-raised),var(--color-night)_75%)]" aria-label="Camera view">
      {isOn
        ? <video ref={videoRef} muted playsInline className="size-full object-cover" aria-label="What the assistant can see" />
        : <div className="grid size-full place-items-center px-6 text-center text-body-md text-night-ink"><span className="flex flex-col items-center gap-2"><Camera className="size-7" />Camera is off. Tap the round button to turn it on.</span></div>}
      <span className="absolute left-2.5 top-2.5">{rec}</span>
      {isOn && (
        <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-2 rounded-control bg-night/85 px-3 py-1.5 text-body-md text-surface">
          <Eye className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">Say &quot;read the nameplate&quot;</span>
          <Button type="button" variant="primary" size="sm" disabled={isReading} onClick={onReadPlate}>{isReading ? "Reading…" : "Read the nameplate"}</Button>
        </div>
      )}
    </div>
  );
}

/** A round icon button that is at least 44px, for the dock. */
export function DockIcon({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-12 shrink-0 place-items-center rounded-control border border-hairline bg-surface text-ink outline-none hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-50">
      {children}
    </button>
  );
}

/** The big round button: it turns the camera on, then keeps a photo. */
export function Shutter({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-[60px] shrink-0 place-items-center rounded-full bg-action text-surface shadow-[0_0_0_5px_var(--color-action-tint),0_0_0_6px_#bfdbfe] outline-none hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-action active:scale-95 disabled:opacity-50 motion-reduce:active:scale-100">
      <Camera className="size-6" />
    </button>
  );
}

export const Dock = ({ children }: { children: ReactNode }) => <footer className="flex shrink-0 items-center justify-center gap-2.5 border-t border-hairline bg-surface p-3">{children}</footer>;

export const DockIcons = { mute: <MicOff className="size-5" />, hand: <Hand className="size-5" /> };

/** The proposed nameplate, drawn over the camera. Nothing is saved until the technician taps Use these. */
export function PlateSheet({ plate, onUse, onRetake, onDismiss }: { plate: Nameplate; onUse: () => void; onRetake: () => void; onDismiss: () => void }) {
  return (
    <>
      <div className="absolute inset-0 z-10 bg-ink/50" aria-hidden="true" onClick={onDismiss} />
      <div role="dialog" aria-label="Nameplate read" className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 rounded-t-[20px] bg-surface p-4 shadow-[0_-8px_24px_rgba(15,23,42,.25)]">
        <div className="flex items-center justify-between gap-2"><h2 className="text-[15px] font-semibold">I read the nameplate</h2><Pill tone="blue">Proposed</Pill></div>
        {([["Make", plate.make], ["Model", plate.model], ["Serial", plate.serial]] as const).map(([label, value]) => (
          <div key={label} className={`flex min-h-11 items-center justify-between gap-2 rounded-control border px-3 text-body-md ${value ? "border-hairline bg-ground" : "border-pill-sent-border bg-pill-sent"}`}>
            <span className="text-ink-2">{label}</span>
            <span className={value ? "font-semibold" : "text-body-md text-pill-sent-ink"}>{value || "Couldn't read it. Say it or retake."}</span>
          </div>
        ))}
        <p className="text-label-sm text-ink-2">Nothing is saved until you tap Use these. A field I can&apos;t read stays empty. I never guess.</p>
        <Button type="button" variant="primary" size="lg" onClick={onUse}>Use these</Button>
        <div className="flex gap-2"><Button type="button" size="lg" className="flex-1" onClick={onRetake}>Retake</Button><Button type="button" size="lg" className="flex-1" onClick={onDismiss}>Dismiss</Button></div>
      </div>
    </>
  );
}

export const ProposedBlock = ({ children }: { children: ReactNode }) => (
  <div className="rounded-card border border-pill-accepted-border bg-pill-accepted p-3 text-body-md text-ink-nav">
    <span className="inline-flex items-center gap-1.5 font-semibold text-pill-accepted-ink"><Sparkles className="size-3.5" />Proposed by {ASSISTANT_NAME}</span>
    <p className="mt-1.5">{children}</p>
  </div>
);
