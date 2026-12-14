import type { ReactNode, RefObject } from "react";
import Link from "next/link";
import { Camera, Check, ChevronLeft, Eye, Hand, Info, Mic, MicOff, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ASSISTANT_NAME, type AssistantItem, type Nameplate } from "@/domain/technical-reports/assistant";

/**
 * The field assistant's look: one phone-width screen at a time, the way the new-report flow is drawn (docs/service_pacts_technical_reports/09).
 * These are presentational only. The session component owns the state and passes in what to show.
 */

/** The phone-width card every assistant screen sits in. `overlay` draws over it, for the nameplate sheet. */
export function Screen({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  return (
    <div className="relative mx-auto flex h-[min(780px,calc(100svh-7rem))] min-h-[600px] w-full max-w-[420px] flex-col overflow-hidden rounded-panel border border-hairline bg-surface shadow-md">
      {children}
      {overlay}
    </div>
  );
}

export function ScreenHeader({ title, badge, back }: { title: string; badge?: ReactNode; back?: { href: string; label?: string } | { onClick: () => void; label: string } }) {
  const backClass = "grid size-11 shrink-0 place-items-center rounded-control text-ink hover:bg-board";
  return (
    <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-hairline px-2">
      {back && ("href" in back
        ? <Link href={back.href} aria-label={back.label ?? "Back to reports"} className={backClass}><ChevronLeft className="size-5" /></Link>
        : <button type="button" aria-label={back.label} onClick={back.onClick} className={backClass}><ChevronLeft className="size-5" /></button>)}
      <h1 className="min-w-0 flex-1 truncate px-1 text-[16px] font-semibold">{title}</h1>
      {badge}
    </header>
  );
}

const BADGE = "inline-flex h-[22px] items-center whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold";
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

/** The voice orb: the app's blue with the same halo as the mic button. It listens (rings), thinks (breathes) and speaks (pulses). */
export function Orb({ state, size }: { state: "idle" | "listening" | "thinking" | "speaking"; size: "sm" | "lg" }) {
  const box = size === "lg" ? "size-40" : "size-14";
  const halo = size === "lg" ? "shadow-[0_0_0_10px_var(--color-action-tint),0_0_0_11px_#bfdbfe]" : "shadow-[0_0_0_5px_var(--color-action-tint),0_0_0_6px_#bfdbfe]";
  const motion = state === "speaking" ? "animate-pulse" : state === "thinking" ? "scale-95 transition-transform duration-700" : "";
  return (
    <div className={`relative grid shrink-0 place-items-center ${size === "lg" ? "size-56" : "size-14"}`} aria-hidden="true">
      {size === "lg" && state === "listening" && <span className="absolute size-40 animate-ping rounded-full border border-[#bfdbfe] [animation-duration:3s] motion-reduce:animate-none" />}
      <span className={`grid ${box} place-items-center rounded-full bg-[radial-gradient(circle_at_34%_26%,var(--color-action-glow),var(--color-action)_52%,var(--color-action-press))] text-surface ${halo} ${motion} motion-reduce:animate-none`}>
        <Mic className={size === "lg" ? "size-11" : "size-6"} />
      </span>
    </div>
  );
}

export function Tile({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-card border border-hairline bg-surface p-3">
      <span className="mt-0.5 shrink-0 text-action">{icon}</span>
      <div><p className="text-[14px] font-semibold">{title}</p><p className="text-[12px] text-ink-2">{text}</p></div>
    </div>
  );
}

export const TILE_ICONS = { listen: <Mic className="size-5" />, look: <Eye className="size-5" />, decide: <Check className="size-5" /> };

export function Note({ tone, children }: { tone: "info" | "warn"; children: ReactNode }) {
  const look = tone === "info" ? "border-pill-in-progress-border bg-pill-in-progress text-[#1e3a8a]" : "border-pill-sent-border bg-pill-sent text-[#78350f]";
  return <div className={`flex gap-2.5 rounded-[10px] border p-3 text-[13px] leading-[18px] ${look}`}><Info className="mt-px size-[18px] shrink-0" /><span>{children}</span></div>;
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
    <li className="flex min-h-11 items-center gap-2.5 rounded-card border border-hairline bg-surface px-3 text-[14px]">
      <span aria-hidden="true" className={`grid size-[22px] shrink-0 place-items-center rounded-full border ${dot}`}>
        {item.result === "done" && <Check className="size-3" strokeWidth={3} />}
        {item.result === "needs_work" && <TriangleAlert className="size-3" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{item.description}</span>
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
        : <div className="grid size-full place-items-center px-6 text-center text-[13px] text-night-ink"><span className="flex flex-col items-center gap-2"><Camera className="size-7" />Camera is off. Tap the round button to turn it on.</span></div>}
      <span className="absolute left-2.5 top-2.5">{rec}</span>
      {isOn && (
        <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-2 rounded-control bg-night/85 px-3 py-1.5 text-[13px] text-surface">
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
          <div key={label} className={`flex min-h-11 items-center justify-between gap-2 rounded-control border px-3 text-[14px] ${value ? "border-hairline bg-ground" : "border-pill-sent-border bg-pill-sent"}`}>
            <span className="text-ink-2">{label}</span>
            <span className={value ? "font-semibold" : "text-[13px] text-pill-sent-ink"}>{value || "Couldn't read it. Say it or retake."}</span>
          </div>
        ))}
        <p className="text-[12px] text-ink-2">Nothing is saved until you tap Use these. A field I can&apos;t read stays empty. I never guess.</p>
        <Button type="button" variant="primary" size="lg" onClick={onUse}>Use these</Button>
        <div className="flex gap-2"><Button type="button" size="lg" className="flex-1" onClick={onRetake}>Retake</Button><Button type="button" size="lg" className="flex-1" onClick={onDismiss}>Dismiss</Button></div>
      </div>
    </>
  );
}

export const ProposedBlock = ({ children }: { children: ReactNode }) => (
  <div className="rounded-card border border-pill-accepted-border bg-pill-accepted p-3 text-[13px] text-ink-nav">
    <span className="inline-flex items-center gap-1.5 font-semibold text-pill-accepted-ink"><Sparkles className="size-3.5" />Proposed by {ASSISTANT_NAME}</span>
    <p className="mt-1.5">{children}</p>
  </div>
);
