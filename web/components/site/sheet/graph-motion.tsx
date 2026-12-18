"use client";

import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Motion for the public site's drawings and sample charts (SP-25): lines that draw themselves, parts that are placed one by
 * one, bars that grow into their months and figures that count up. Same curve as the rest of design A. Under reduced motion
 * every piece is at rest from the start, and the server HTML always carries the final picture's text and numbers.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * When a piece plays: on load (the hero), the first time it is on screen, or with its `ChartInView` parent (`parent`), for
 * pieces that can sit outside the viewport sideways, such as cells in a chart that scrolls horizontally on a phone.
 */
type Trigger = "load" | "view" | "parent";

function playOn(trigger: Trigger, amount = 0.4) {
  if (trigger === "parent") return {};
  return trigger === "load" ? { animate: "shown" } : { whileInView: "shown", viewport: { once: true, amount } };
}

/** The first state of a piece: at rest under reduced motion, hidden otherwise; a `parent` piece takes its parent's. */
function startOf(trigger: Trigger, isReduced: boolean | null) {
  if (trigger === "parent") return {};
  return { initial: isReduced ? false : ("hidden" as const) };
}

/**
 * A chart's box that plays every `parent` piece inside it the first time a part of the box is on screen. Use it when the
 * pieces themselves may never be in view, like the months of a year band that scrolls sideways on a phone.
 */
export function ChartInView({ children, className }: { children: ReactNode; className?: string }) {
  const isReduced = useReducedMotion();
  return (
    <motion.div className={className} initial={isReduced ? false : "hidden"} whileInView="shown" viewport={{ once: true, amount: 0.3 }}>
      {children}
    </motion.div>
  );
}

/** An SVG outline (path, rect or circle) drawn with a pen stroke. `as` picks the element; the rest are its attributes. */
export function DrawnLine({ as = "path", delay = 0, duration = 1.1, trigger = "load", ...attributes }: { as?: "path" | "rect" | "circle"; delay?: number; duration?: number; trigger?: Trigger } & Record<string, unknown>) {
  const isReduced = useReducedMotion();
  const Shape = as === "rect" ? motion.rect : as === "circle" ? motion.circle : motion.path;
  return (
    <Shape
      {...attributes}
      variants={{ hidden: { pathLength: 0 }, shown: { pathLength: 1, transition: { duration, delay, ease: EASE } } }}
      initial={isReduced ? false : "hidden"}
      {...playOn(trigger)}
    />
  );
}

/** A part of a drawing (a unit, a fan, a label) set down in its place: it fades in and settles from a little larger. */
export function PlacedPart({ children, delay = 0, trigger = "load" }: { children: ReactNode; delay?: number; trigger?: Trigger }) {
  const isReduced = useReducedMotion();
  return (
    <motion.g
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
      variants={{ hidden: { opacity: 0, scale: 1.12 }, shown: { opacity: 1, scale: 1, transition: { duration: 0.55, delay, ease: EASE } } }}
      initial={isReduced ? false : "hidden"}
      {...playOn(trigger)}
    >
      {children}
    </motion.g>
  );
}

/** A survey line that sweeps once across a drawing from left to right, as if the estimator were walking it. Inside an SVG. */
export function SurveySweep({ x, y, width, height, delay = 0, duration = 1.8 }: { x: number; y: number; width: number; height: number; delay?: number; duration?: number }) {
  const isReduced = useReducedMotion();
  if (isReduced) return null;
  return (
    <motion.g aria-hidden="true" initial={{ x, opacity: 0 }} animate={{ x: [x, x + width], opacity: [0, 1, 1, 0] }} transition={{ duration, delay, ease: "easeInOut", times: [0, 0.1, 0.85, 1] }}>
      <rect x={-24} y={y} width={24} height={height} className="fill-action-glow/10" />
      <rect x={0} y={y} width={1.5} height={height} className="fill-action-glow" />
    </motion.g>
  );
}

/**
 * A row of month cells whose lit months grow up from the baseline one after another. `cellClass` styles every cell, `litClass`
 * the months with a visit. Each lit cell keeps its screen-reader label.
 */
export function MonthCells({ months, cellClass, litClass, offClass, delay = 0, step = 0.05, trigger = "parent" }: { months: readonly number[]; cellClass: string; litClass: string; offClass: string; delay?: number; step?: number; trigger?: Trigger }) {
  const isReduced = useReducedMotion();
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => {
        const isLit = months.includes(i);
        if (!isLit) {
          return <span key={i} className={`${cellClass} ${offClass}`} />;
        }
        return (
          <motion.span
            key={i}
            className={`${cellClass} ${litClass} origin-bottom motion-reduce:transform-none! motion-reduce:opacity-100!`}
            variants={{ hidden: { opacity: 0.15, scaleY: 0.3 }, shown: { opacity: 1, scaleY: 1, transition: { duration: 0.45, delay: delay + i * step, ease: EASE } } }}
            {...startOf(trigger, isReduced)}
            {...playOn(trigger, 0.6)}
          >
            <span className="sr-only">{`Visit in month ${i + 1}`}</span>
          </motion.span>
        );
      })}
    </>
  );
}

const money = (dollars: number) => `$${Math.round(dollars).toLocaleString("en-CA")}`;

/**
 * A dollar figure that counts up from zero once, on load or the first time it is on screen. The server HTML and a
 * reduced-motion visitor get the final amount; the text is written straight into the element so nothing re-renders.
 */
export function CountedMoney({ dollars, delay = 0, duration = 1.1, trigger = "load", className }: { dollars: number; delay?: number; duration?: number; trigger?: Trigger; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isReduced = useReducedMotion();
  const isInView = useInView(ref, { once: true, amount: 0.6 });
  const shouldPlay = trigger === "load" || isInView;

  useEffect(() => {
    const element = ref.current;
    if (!element || isReduced || !shouldPlay) return;
    element.textContent = money(0);
    const controls = animate(0, dollars, {
      duration,
      delay,
      ease: EASE,
      onUpdate: (latest) => {
        element.textContent = money(Math.round(latest / 10) * 10);
      },
      onComplete: () => {
        element.textContent = money(dollars);
      },
    });
    return () => {
      controls.stop();
      element.textContent = money(dollars);
    };
  }, [dollars, delay, duration, isReduced, shouldPlay]);

  return (
    <span ref={ref} className={`tabular-nums ${className ?? ""}`}>
      {money(dollars)}
    </span>
  );
}

/** A check mark drawn with a pen stroke, one after another down a list. `className` sets its size and stroke colour. */
export function PenTick({ delay = 0, className, trigger = "view" }: { delay?: number; className: string; trigger?: Trigger }) {
  const isReduced = useReducedMotion();
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`shrink-0 fill-none ${className}`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <motion.path
        className="motion-reduce:[stroke-dasharray:none]! motion-reduce:[stroke-dashoffset:0]!"
        d="m4 10 4 4 8-9"
        variants={{ hidden: { pathLength: 0 }, shown: { pathLength: 1, transition: { duration: 0.4, delay, ease: "easeOut" } } }}
        initial={isReduced ? false : "hidden"}
        {...playOn(trigger, 1)}
      />
    </svg>
  );
}

/** Text that slides in from the left a moment after its row, like a value being filled in. Used for an import's mapped type. */
export function FilledIn({ children, delay = 0, className, trigger = "view" }: { children: ReactNode; delay?: number; className?: string; trigger?: Trigger }) {
  const isReduced = useReducedMotion();
  return (
    <motion.span
      className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:opacity-100!`}
      variants={{ hidden: { opacity: 0, x: -10 }, shown: { opacity: 1, x: 0, transition: { duration: 0.45, delay, ease: EASE } } }}
      initial={isReduced ? false : "hidden"}
      {...playOn(trigger, 1)}
    >
      {children}
    </motion.span>
  );
}
