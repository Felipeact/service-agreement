"use client";

import { useRef, useState, useTransition, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import type { ShelfState } from "../_actions/shelf";

/** What a swipe offers: Delete for a draft, Archive for a finished report, Restore for an archived one (SP-19). */
export type SwipeAction = "delete" | "archive" | "restore";

type Props = {
  reportId: string;
  action: SwipeAction;
  /** The report's name for screen readers, e.g. "TR-0142, Tidewater Hotel". */
  name: string;
  run: (id: string) => Promise<ShelfState>;
  children: ReactNode;
};

/** How far the card slides to show its button, and how far a drag must go before it stays open. */
const OPEN_PX = 96;
const SNAP_PX = 48;

const LOOK: Record<SwipeAction, { label: string; confirm: string | null; icon: typeof Trash2; tone: string }> = {
  delete: { label: "Delete", confirm: "Delete?", icon: Trash2, tone: "bg-danger text-surface" },
  archive: { label: "Archive", confirm: null, icon: Archive, tone: "bg-ink-nav text-surface" },
  restore: { label: "Restore", confirm: null, icon: ArchiveRestore, tone: "bg-action text-surface" },
};

/**
 * A report card that slides left to show one action, like a phone's mail list. Delete asks once more ("Delete?") because a draft is
 * gone for good; Archive and Restore act at once. A tap on the card still opens the report. Keyboard users reach the button with Tab,
 * which slides the card open, so nothing depends on the gesture alone.
 */
export function SwipeCard({ reportId, action, name, run, children }: Props) {
  const router = useRouter();
  const [offset, setOffset] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isRunning, startRunning] = useTransition();
  const drag = useRef<{ x: number; y: number; base: number; isSideways: boolean | null } | null>(null);
  const didDrag = useRef(false);
  const look = LOOK[action];
  const Icon = look.icon;

  const close = () => {
    setIsOpen(false);
    setOffset(0);
    setIsConfirming(false);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, base: isOpen ? -OPEN_PX : 0, isSideways: null };
    didDrag.current = false;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Decide once whether this is a sideways swipe or a scroll, so scrolling the list never moves a card.
    if (start.isSideways === null && Math.abs(dx) + Math.abs(dy) > 8) start.isSideways = Math.abs(dx) > Math.abs(dy);
    if (!start.isSideways) return;
    didDrag.current = true;
    setIsDragging(true);
    setOffset(Math.max(-OPEN_PX - 24, Math.min(0, start.base + dx)));
  };

  const handlePointerEnd = () => {
    const start = drag.current;
    drag.current = null;
    setIsDragging(false);
    if (!start?.isSideways) return;
    const shouldOpen = offset < -SNAP_PX;
    setIsOpen(shouldOpen);
    setOffset(shouldOpen ? -OPEN_PX : 0);
    if (!shouldOpen) setIsConfirming(false);
  };

  // A drag must not also open the report; a tap on an open card closes it instead of opening.
  const handleClickCapture = (event: MouseEvent) => {
    if (didDrag.current || isOpen) {
      event.preventDefault();
      event.stopPropagation();
      didDrag.current = false;
      if (isOpen) close();
    }
  };

  const handleAction = () => {
    if (look.confirm && !isConfirming) {
      setIsConfirming(true);
      return;
    }
    setMessage(null);
    startRunning(async () => {
      const outcome = await run(reportId);
      if (!outcome.success) {
        setMessage(outcome.message);
        close();
        return;
      }
      close();
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="relative overflow-hidden rounded-panel" onFocus={(event) => { if (event.target instanceof HTMLButtonElement) { setIsOpen(true); setOffset(-OPEN_PX); } }}>
        <button
          type="button"
          onClick={handleAction}
          onBlur={() => { if (!isRunning) close(); }}
          disabled={isRunning}
          aria-label={`${isConfirming ? "Confirm delete" : look.label}: ${name}`}
          className={`absolute inset-y-0 right-0 flex w-24 flex-col items-center justify-center gap-1 text-label-sm font-bold ${look.tone} disabled:opacity-60`}
        >
          <Icon aria-hidden="true" className="size-5" />
          {isRunning ? "…" : isConfirming ? look.confirm : look.label}
        </button>
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClickCapture={handleClickCapture}
          style={{ transform: `translateX(${offset}px)` }}
          className={`relative touch-pan-y select-none ${isDragging ? "" : "transition-transform duration-200 motion-reduce:transition-none"}`}
        >
          {children}
        </div>
      </div>
      {message && <p role="alert" className="px-1 text-label-sm font-medium text-danger">{message}</p>}
    </div>
  );
}
