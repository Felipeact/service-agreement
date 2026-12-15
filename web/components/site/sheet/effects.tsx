"use client";

import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type Variants } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Design A's motion set, all drawn from the drafting table: a crosshair over the Night sheets, lines that draw themselves,
 * outlines that fill with ink, a rail that follows the reading. Every piece starts at rest under reduced motion.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

/** The page's scroll as a glow line under the header, like a dimension being drawn across the sheet. */
export function ScrollRule() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 });
  return <motion.div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-action-glow motion-reduce:hidden" style={{ scaleX }} />;
}

/**
 * A drafting crosshair that follows a mouse or pen over a Night sheet, with the point's coordinates on the grid. It listens on
 * its parent, so put it inside a `relative` section. Only for fine pointers: a finger never sees it.
 */
export function DraftingCursor() {
  const host = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotion();
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const springX = useSpring(x, { stiffness: 500, damping: 40 });
  const springY = useSpring(y, { stiffness: 500, damping: 40 });
  const [isOn, setIsOn] = useState(false);
  const [label, setLabel] = useState("");

  useEffect(() => {
    const parent = host.current?.parentElement;
    if (!parent || isReduced || !window.matchMedia("(pointer: fine)").matches) return;
    const handleMove = (event: PointerEvent) => {
      const box = parent.getBoundingClientRect();
      const px = event.clientX - box.left;
      const py = event.clientY - box.top;
      x.set(px);
      y.set(py);
      // Grid squares are 32px: the label reads the square, like a sheet reference.
      setLabel(`${Math.floor(px / 32) + 1}, ${Math.floor(py / 32) + 1}`);
      setIsOn(true);
    };
    const handleLeave = () => setIsOn(false);
    parent.addEventListener("pointermove", handleMove);
    parent.addEventListener("pointerleave", handleLeave);
    return () => {
      parent.removeEventListener("pointermove", handleMove);
      parent.removeEventListener("pointerleave", handleLeave);
    };
  }, [isReduced, x, y]);

  return (
    <div ref={host} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${isOn ? "opacity-100" : "opacity-0"}`}>
      <motion.div className="absolute inset-y-0 left-0 w-px bg-action-glow/30" style={{ x: springX }} />
      <motion.div className="absolute inset-x-0 top-0 h-px bg-action-glow/30" style={{ y: springY }} />
      <motion.div className="absolute top-0 left-0" style={{ x: springX, y: springY }}>
        <span className="absolute -top-1 -left-1 size-2 rounded-full border border-action-glow" />
        <span className="absolute top-2 left-3 rounded-sm bg-night-raised/90 px-1.5 py-0.5 text-label-sm font-semibold text-action-glow tabular-nums">{label}</span>
      </motion.div>
    </div>
  );
}

const LINE: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.04 } } };
const LINE_WORD: Variants = { hidden: { y: "105%" }, shown: { y: "0%", transition: { duration: 0.6, ease: EASE } } };

/** A heading whose words rise out of their baseline the first time it comes into view. The full text stays the accessible name. */
export function RisingHeading({ text, className, as = "h2", id }: { text: string; className: string; as?: "h2" | "h3"; id?: string }) {
  const isReduced = useReducedMotion();
  const Tag = as === "h2" ? motion.h2 : motion.h3;
  const words = text.split(" ");
  return (
    <Tag id={id} className={className} aria-label={text} variants={LINE} initial={isReduced ? false : "hidden"} whileInView="shown" viewport={{ once: true, amount: 0.6 }}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span className="inline-block motion-reduce:transform-none! motion-reduce:opacity-100!" variants={LINE_WORD}>
              {word}
            </motion.span>
          </span>
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}

const ITEM: Variants = { hidden: { opacity: 0, y: 16 }, shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };

/** A list whose items arrive one after another, on load (`onLoad`) or the first time it comes into view. */
export function StaggerList({ children, className, as = "ul", onLoad = false, delay = 0 }: { children: ReactNode; className?: string; as?: "ul" | "ol"; onLoad?: boolean; delay?: number }) {
  const isReduced = useReducedMotion();
  const Tag = as === "ul" ? motion.ul : motion.ol;
  const trigger = onLoad ? { animate: "shown" } : { whileInView: "shown", viewport: { once: true, amount: 0.15 } };
  return (
    <Tag className={className} variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.08, delayChildren: delay } } }} initial={isReduced ? false : "hidden"} {...trigger}>
      {children}
    </Tag>
  );
}

/** One item of a `StaggerList`. */
export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.li className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:opacity-100!`} variants={ITEM}>
      {children}
    </motion.li>
  );
}

/** A tick drawn with a pen stroke the first time it comes into view. */
export function DrawnTick({ delay = 0 }: { delay?: number }) {
  const isReduced = useReducedMotion();
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 size-[18px] shrink-0 fill-none stroke-action" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <motion.path className="motion-reduce:[stroke-dasharray:none]! motion-reduce:[stroke-dashoffset:0]!" d="M4.5 12.5l5 5 10-11" initial={isReduced ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 1 }} transition={{ duration: 0.5, delay, ease: "easeOut" }} />
    </svg>
  );
}

/** Drifts its content against the scroll, a little, so a sample screen floats over the sheet. */
export function Drift({ children, className, distance = 40 }: { children: ReactNode; className?: string; distance?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], isReduced ? [0, 0] : [distance, -distance]);
  return (
    <motion.div ref={ref} className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:opacity-100!`} style={{ y }}>
      {children}
    </motion.div>
  );
}

/** Grows from slightly small to full size as it scrolls into view, like a sheet laid down on the table. */
export function LayDown({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const scale = useTransform(scrollYProgress, [0, 1], isReduced ? [1, 1] : [0.88, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.5], isReduced ? [1, 1] : [0.4, 1]);
  return (
    <motion.div ref={ref} className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:opacity-100!`} style={{ scale, opacity }}>
      {children}
    </motion.div>
  );
}

/** A rail beside a sequence that draws down as the reader moves through it. Sits on the left edge of its `relative` parent. */
export function ReadingRail() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 60%", "end 60%"] });
  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-hairline">
      <motion.div className="h-full w-full origin-top bg-action motion-reduce:hidden" style={{ scaleY: scrollYProgress }} />
    </div>
  );
}

/** A step number in outline grey that turns to the action blue while its step is in the middle of the screen. */
export function StepNumber({ n }: { n: number }) {
  return (
    <motion.span
      aria-hidden="true"
      className="text-[64px] leading-none font-extrabold tracking-[-0.05em] tabular-nums sm:text-[88px]"
      initial={{ color: "#cbd5e1" }}
      whileInView={{ color: "#2563eb" }}
      viewport={{ amount: 0.9, margin: "-30% 0px -30% 0px" }}
      transition={{ duration: 0.4 }}
    >
      {n}
    </motion.span>
  );
}

/**
 * A word set in outline that fills with ink from left to right as it crosses the screen. The filled copy is the visible one;
 * the outline under it is decoration.
 */
export function InkFill({ text, className, id }: { text: string; className: string; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 90%", "start 40%"] });
  const reveal = useTransform(scrollYProgress, [0, 1], isReduced ? [0, 0] : [100, 0]);
  const clipPath = useTransform(reveal, (right) => `inset(0 ${right}% 0 0)`);
  return (
    <h2 ref={ref} id={id} className={`relative ${className}`}>
      <span aria-hidden="true" className="text-transparent [-webkit-text-stroke:1.5px_var(--color-line-strong)]">
        {text}
      </span>
      <motion.span className="absolute inset-0 motion-reduce:[clip-path:none]!" style={{ clipPath }}>
        {text}
      </motion.span>
    </h2>
  );
}

/** A paragraph whose words light up as the reader scrolls through it, so the eye is led down the text. */
export function ReadAlong({ text, className }: { text: string; className: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const isReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      {words.map((word, index) => (
        <ReadAlongWord key={`${word}-${index}`} progress={scrollYProgress} from={index / words.length} to={(index + 1) / words.length} isStill={Boolean(isReduced)}>
          {word}
          {index < words.length - 1 ? " " : ""}
        </ReadAlongWord>
      ))}
    </p>
  );
}

function ReadAlongWord({ children, progress, from, to, isStill }: { children: ReactNode; progress: ReturnType<typeof useScroll>["scrollYProgress"]; from: number; to: number; isStill: boolean }) {
  const opacity = useTransform(progress, [from, to], isStill ? [1, 1] : [0.22, 1]);
  return (
    <motion.span className="motion-reduce:opacity-100!" style={{ opacity }}>
      {children}
    </motion.span>
  );
}

/** The voice wave under the assistant: bars breathing at different speeds, like a voice heard from the site. */
export function VoiceWave({ bars = 32 }: { bars?: number }) {
  const isReduced = useReducedMotion();
  return (
    <div className="flex items-center gap-4 rounded-panel border border-night-line bg-night-raised/80 px-5 py-4">
      <span className="relative flex size-3 shrink-0">
        <span className={`absolute inset-0 rounded-full bg-action-glow ${isReduced ? "" : "animate-ping"} opacity-60`} />
        <span className="relative size-3 rounded-full bg-action-glow" />
      </span>
      <span className="text-body-md font-semibold text-surface">Pacts is listening</span>
      <div aria-hidden="true" className="flex h-8 flex-1 items-center justify-end gap-[3px]">
        {Array.from({ length: bars }, (_, index) => {
          // A fixed, varied rhythm per bar (no randomness, so the server and the browser draw the same thing).
          const peak = 0.35 + ((index * 37) % 61) / 100;
          const duration = 0.7 + ((index * 53) % 47) / 100;
          return (
            <motion.span
              key={index}
              className="h-full w-[3px] origin-center rounded-full bg-action-glow motion-reduce:[transform:scaleY(0.4)]!"
              initial={{ scaleY: 0.2 }}
              animate={isReduced ? { scaleY: 0.4 } : { scaleY: [0.2, peak, 0.3, peak * 0.8, 0.2] }}
              transition={isReduced ? { duration: 0 } : { duration, repeat: Infinity, ease: "easeInOut", delay: (index % 7) * 0.08 }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** The section index of a long page: the section being read is marked by a bar that slides to it. */
export function SectionIndex({ sections }: { sections: readonly { id: string; label: string }[] }) {
  const [current, setCurrent] = useState(sections[0]?.id ?? "");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setCurrent(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -60% 0px" },
    );
    for (const section of sections) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [sections]);
  return (
    <ol className="sticky top-24 flex flex-col border-t-2 border-ink">
      {sections.map((section, index) => {
        const isCurrent = section.id === current;
        return (
          <li key={section.id} className="relative border-b border-hairline">
            {isCurrent && <motion.span layoutId="section-marker" aria-hidden="true" className="absolute inset-y-1 -left-3 w-0.5 rounded-full bg-action" transition={{ type: "spring", stiffness: 400, damping: 35 }} />}
            <a href={`#${section.id}`} aria-current={isCurrent ? "location" : undefined} className={`flex min-h-11 items-start gap-3 py-2.5 text-body-md transition-colors ${isCurrent ? "font-semibold text-ink" : "text-ink-nav hover:text-ink"}`}>
              <span className="w-5 shrink-0 font-semibold tabular-nums text-ink">{index + 1}</span>
              {section.label}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** The monthly or annual choice: a white pill slides under the one that is on. Each choice is a link, so the price comes from the address. */
export function BillingSwitch({ choices, current }: { choices: readonly { key: string; label: string; href: string }[]; current: string }) {
  return (
    <nav aria-label="Billing" className="flex w-fit rounded-control border border-night-line p-1">
      {choices.map((choice) => {
        const isOn = choice.key === current;
        return (
          <Link key={choice.key} href={choice.href} replace scroll={false} aria-current={isOn ? "page" : undefined} className={`relative inline-flex min-h-11 items-center rounded-[6px] px-4 text-body-md font-semibold transition-colors ${isOn ? "text-ink" : "text-night-ink hover:text-surface"}`}>
            {isOn && <motion.span layoutId="billing-pill" aria-hidden="true" className="absolute inset-0 rounded-[6px] bg-surface" transition={{ type: "spring", stiffness: 450, damping: 35 }} />}
            <span className="relative">{choice.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
