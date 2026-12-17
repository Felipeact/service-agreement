import type { ConfirmView } from "@/application/ports";
import { KIND_LABELS } from "@/domain/technical-reports";

const RESULT_TEXT = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" } as const;
const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" });

type Ok = Extract<ConfirmView, { state: "ok" }>;

/** The report as the client reads it before confirming. Static text only. */
export function ClientReport({ view }: { view: Ok }) {
  return (
    <article className="flex flex-col gap-4 rounded-panel border border-hairline bg-surface p-4 shadow-card sm:p-5">
      <header className="flex flex-col gap-1">
        <p className="text-label-sm font-semibold text-ink-2">{view.company}</p>
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">Service report {view.report}{view.version > 1 ? ` (correction ${view.version})` : ""}</h1>
        <p className="text-body-md text-ink-2">{KIND_LABELS[view.kind]} · {day.format(new Date(view.workDate))} · {view.technician}</p>
        <p className="text-body-md">{view.clientName}{view.siteAddress ? ` · ${view.siteAddress}` : ""}</p>
      </header>
      {view.summary && <p className="text-body-md font-medium">{view.summary}</p>}
      {view.description && <p className="whitespace-pre-wrap text-body-md text-ink-2">{view.description}</p>}
      {view.units.map((unit, index) => (
        <section key={index} className="flex flex-col gap-2 border-t border-hairline pt-3">
          <h2 className="text-body-md font-semibold">{[unit.tag, unit.type].filter(Boolean).join(" · ")}</h2>
          {(unit.model || unit.serial) && <p className="text-label-sm text-ink-2">{[unit.model, unit.serial ? `Serial ${unit.serial}` : null].filter(Boolean).join(" · ")}</p>}
          <ul className="flex flex-col gap-1.5 text-body-md">
            {unit.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                {item.description} <strong className="font-semibold">· {item.result ? RESULT_TEXT[item.result] : "Not answered"}</strong>
                {item.note && <span className="block text-label-sm text-ink-2">{item.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {view.recommendedWork.length > 0 && (
        <section className="border-t border-hairline pt-3">
          <h2 className="text-body-md font-semibold">Recommended work</h2>
          <ul className="list-disc pl-5 text-body-md">{view.recommendedWork.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </section>
      )}
    </article>
  );
}
