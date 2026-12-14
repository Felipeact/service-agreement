"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { AgreementMock, EmailMock, ImportMock, PortalMock, ScheduleMock, YearBand } from "@/components/site/mock-ui";
import { STEPS } from "@/components/site/content";

const VISUALS: readonly ReactNode[] = [
  <ImportMock key="import" />,
  <ScheduleMock key="build" />,
  <EmailMock key="send" />,
  <PortalMock key="decide" />,
  <AgreementMock key="sign" />,
  <YearBand key="renew" className="[&_figcaption]:text-ink-2" />,
];

/**
 * Concept B's six steps as one slide at a time (after servicetitan.com's feature carousel): the sample screen on the
 * left, the step on the right, and dots plus a "Next" control that names the next step. Nothing advances on its own.
 */
export function StepCarousel() {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const next = STEPS[(index + 1) % STEPS.length];

  const handleSelect = (target: number) => setIndex((target + STEPS.length) % STEPS.length);

  return (
    <div className="flex flex-col gap-6" aria-roledescription="carousel" aria-label="How a deal moves">
      <div className="flex min-h-[30rem] items-center overflow-hidden rounded-[24px] bg-ground p-5 sm:p-8 lg:p-12">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step.n}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="grid w-full items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14"
          >
            <div className="order-2 min-w-0 lg:order-1">{VISUALS[index]}</div>
            <div className="order-1 flex flex-col gap-4 lg:order-2" aria-live="polite">
              <p className="text-[14px] font-semibold text-action">
                Step {step.n} of {STEPS.length}, {step.who.toLowerCase()}
              </p>
              <h3 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-ink sm:text-[32px]">{step.summary}</h3>
              <p className="max-w-[48ch] text-[16px] leading-relaxed text-ink-nav">{step.detail}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center" role="group" aria-label="Choose a step">
          {STEPS.map((item, i) => (
            <button
              key={item.n}
              type="button"
              onClick={() => handleSelect(i)}
              aria-label={`Step ${item.n}: ${item.title}`}
              aria-current={i === index ? "step" : undefined}
              className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-action"
            >
              <span className={`block rounded-full transition-all ${i === index ? "h-2.5 w-6 bg-action" : "size-2.5 bg-line-strong"}`} />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => handleSelect(index + 1)}
          className="flex min-h-11 items-center gap-3 rounded-full pl-4 text-[15px] font-semibold text-ink outline-none focus-visible:outline-2 focus-visible:outline-action"
        >
          <span className="hidden sm:inline">{index === STEPS.length - 1 ? "Back to the start" : `Next: ${next.title}`}</span>
          <span className="sr-only sm:hidden">Next step</span>
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full border border-line-strong bg-surface">
            <svg viewBox="0 0 20 20" className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m8 5 5 5-5 5" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  );
}
