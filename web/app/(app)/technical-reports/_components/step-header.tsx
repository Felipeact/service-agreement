import { STEPS } from "./steps";

/**
 * Where the technician is in the editor: a segmented bar (one segment per step, filled up to the current one)
 * and the step's name. Presentational only; the tapped step is handled by the parent.
 */
export function StepHeader({ current, onGo }: { current: number; onGo: (index: number) => void }) {
  const step = STEPS[current]!;
  return (
    <header className="flex flex-col gap-2" aria-label="Report steps">
      <ol className="flex gap-1.5">
        {STEPS.map((item, index) => (
          <li key={item.id} className="flex-1">
            <button
              type="button"
              onClick={() => onGo(index)}
              aria-current={index === current ? "step" : undefined}
              aria-label={`Step ${index + 1} of ${STEPS.length}: ${item.label}`}
              className="group flex h-11 w-full items-center outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <span className={`h-1.5 w-full rounded-full transition-colors ${index <= current ? "bg-action" : "bg-hairline group-hover:bg-line-strong"}`} />
            </button>
          </li>
        ))}
      </ol>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[20px] font-extrabold tracking-tight lg:text-[17px] lg:font-semibold">{step.title}</h2>
        <p className="shrink-0 text-body-md text-ink-2">Step {current + 1} of {STEPS.length}</p>
      </div>
    </header>
  );
}
