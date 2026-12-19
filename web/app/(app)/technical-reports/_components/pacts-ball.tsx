"use client";

import { useEffect, useRef, type RefObject } from "react";

/** What Pacts is doing, as the ball shows it. */
export type BallState = "idle" | "listening" | "thinking" | "speaking" | "standby";

type Props = {
  state: BallState;
  /** The technician's live microphone level, 0 to 1, while listening; `null` plays a believable level for the state. */
  level?: RefObject<number | null>;
  /** For the screen reader: what the picture shows. */
  label: string;
  className?: string;
};

/** How loud each state looks when no microphone drives it: a talking rhythm, never a flat loop. */
export function simulatedLevel(state: BallState, t: number): number {
  const talk = Math.abs(Math.sin(t * 3.1) * Math.sin(t * 1.27 + 0.6)) * (0.6 + 0.4 * Math.sin(t * 0.43));
  if (state === "listening") return 0.18 + 0.55 * talk;
  if (state === "speaking") return 0.35 + 0.6 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1.1));
  if (state === "thinking") return 0.12;
  return 0.04;
}

/**
 * Pacts' ball (SP-21, approved mockup): the site's gradient swirling inside a shape that slowly changes. Listening, it swells with the
 * technician's voice; speaking, it pulses faster with rings going out; thinking, it turns quickly and draws in; on stand by it goes grey
 * and still. The look is CSS (`.pacts-ball` in globals.css), so it works on every phone with no WebGL; a frame loop only feeds the
 * voice level into `--level`. It stops off screen and in a hidden tab, and stays still under reduced motion.
 */
export function PactsBall({ state, level, label, className = "" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const element = host.current;
    if (!element || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let isVisible = true;
    // Older browsers (and test runners) have no IntersectionObserver: the ball then simply keeps drawing while the tab is shown.
    const seen = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => { isVisible = Boolean(entry?.isIntersecting); });
    seen?.observe(element);
    let frame = 0;
    let last = performance.now();
    let clock = 0;
    let shown = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!isVisible || document.hidden) {
        last = now;
        return;
      }
      const delta = Math.min((now - last) / 1000, 0.05);
      last = now;
      clock += delta;
      const current = stateRef.current;
      const heard = current === "listening" ? level?.current : null;
      const target = current === "standby" ? 0 : heard === null || heard === undefined ? simulatedLevel(current, clock) : Math.min(1, heard);
      shown += (target - shown) * Math.min(1, delta * 9);
      element.style.setProperty("--level", shown.toFixed(3));
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      seen?.disconnect();
    };
  }, [level]);

  return (
    <div ref={host} role="img" aria-label={label} data-state={state} className={`pacts-ball relative shrink-0 ${className}`}>
      <span aria-hidden="true" className="ring" />
      <span aria-hidden="true" className="ring" />
      <span aria-hidden="true" className="blob">
        <span className="swirl" />
        <span className="shine" />
      </span>
    </div>
  );
}
