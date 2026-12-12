import type { ReportRecord } from "@/application/ports";
import { SectionPanel } from "@/components/ui/section-panel";
import { KIND_LABELS, checklistProgress } from "@/domain/technical-reports";

const RESULT_TEXT = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" } as const;

/** A report that can no longer be edited: what was written, as the client reads it. */
export function ReportDetail({ report }: { report: ReportRecord }) {
  return (
    <div className="flex flex-col gap-4">
      <SectionPanel id="detail-work" title="The work" note={`${KIND_LABELS[report.kind]} · ${report.workDate} · ${report.technicianName}`}>
        <dl className="grid gap-3 text-[14px] sm:grid-cols-2">
          <div><dt className="text-[12px] text-ink-2">Client</dt><dd>{report.clientName}</dd></div>
          <div><dt className="text-[12px] text-ink-2">Site</dt><dd>{report.siteAddress ?? "Not given"}</dd></div>
        </dl>
        {report.summary && <p className="mt-4 text-[14px] font-medium">{report.summary}</p>}
        {report.description && <p className="mt-2 whitespace-pre-wrap text-[14px] text-ink-2">{report.description}</p>}
      </SectionPanel>
      {report.units.map((unit, index) => {
        const progress = checklistProgress(unit.items);
        return (
          <SectionPanel key={index} id={`detail-unit-${index}`} title={[unit.tag, unit.type].filter(Boolean).join(" · ")} note={`${progress.answered} of ${progress.total} checks answered`}>
            <ul className="flex flex-col gap-2 text-[14px]">
              {unit.items.map((item, itemIndex) => (
                <li key={itemIndex} className="flex flex-col gap-0.5">
                  <span>{item.description} <strong className="font-semibold">· {item.result ? RESULT_TEXT[item.result] : "Not answered"}</strong></span>
                  {item.note && <span className="text-[12px] text-ink-2">{item.note}</span>}
                </li>
              ))}
            </ul>
          </SectionPanel>
        );
      })}
      {report.recommendedWork.length > 0 && (
        <SectionPanel id="detail-recommended" title="Recommended work">
          <ul className="list-disc pl-5 text-[14px]">{report.recommendedWork.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </SectionPanel>
      )}
    </div>
  );
}
