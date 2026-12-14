"use client";

import { MotionConfig, motion, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

/** Design A's one curve: quick out, long settle, like a pen slowing at the end of a line. */
const EASE = [0.16, 1, 0.3, 1] as const;

/** Every animation of the design honours the visitor's reduced-motion setting: each piece also starts at rest when it is on. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const WORDS: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.055, delayChildren: 0.08 } } };
const WORD: Variants = { hidden: { y: "108%" }, shown: { y: "0%", transition: { duration: 0.7, ease: EASE } } };

/**
 * The page's headline, rising word by word out of its own baseline once, on load. Each word is clipped by its line box, so
 * nothing slides over other text. The heading's text stays whole for screen readers and search.
 */
export function OpeningTitle({ text, className }: { text: string; className: string }) {
  const words = text.split(" ");
  const isReduced = useReducedMotion();
  return (
    <motion.h1 className={className} variants={WORDS} initial={isReduced ? false : "hidden"} animate="shown" aria-label={text}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span className="inline-block motion-reduce:transform-none! motion-reduce:opacity-100!" variants={WORD}>
              {word}
            </motion.span>
          </span>
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </motion.h1>
  );
}

/** Rises a little and fades in once, on load, after the headline. `from` sets the direction: below, or the right for a drawing. */
export function Arrive({ children, delay = 0, from = "below", className }: { children: ReactNode; delay?: number; from?: "below" | "right"; className?: string }) {
  const offset = from === "right" ? { x: 32 } : { y: 18 };
  const isReduced = useReducedMotion();
  return (
    <motion.div className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:opacity-100!`} initial={isReduced ? false : { opacity: 0, ...offset }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ duration: 0.8, delay, ease: EASE }}>
      {children}
    </motion.div>
  );
}

/** Settles into place once, the first time a third of it is on screen. */
export function Settle({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const isReduced = useReducedMotion();
  return (
    <motion.div className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:opacity-100!`} initial={isReduced ? false : { opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.8, delay, ease: EASE }}>
      {children}
    </motion.div>
  );
}

/** A heavy rule drawn from left to right the first time it comes into view, like a line on a drawing. Sits on the top edge of its parent. */
export function DrawnRule({ className = "bg-ink", delay = 0 }: { className?: string; delay?: number }) {
  const isReduced = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      className={`absolute inset-x-0 top-0 h-0.5 origin-left motion-reduce:transform-none! ${className}`}
      initial={isReduced ? false : { scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 1 }}
      transition={{ duration: 0.9, delay, ease: EASE }}
    />
  );
}
