import type { ReportPhoto, ReportRecord } from "@/application/ports";
import { SectionPanel } from "@/components/ui/section-panel";
import { KIND_LABELS, checklistProgress } from "@/domain/technical-reports";

const RESULT_TEXT = { done: "Done", not_done: "Not done", needs_work: "Needs work", na: "Not applicable" } as const;

/** A report that can no longer be edited: what was written, as the client reads it. */
export function ReportDetail({ report, photos = [] }: { report: ReportRecord; photos?: ReportPhoto[] }) {
  return (
    <div className="flex flex-col gap-4">
      <SectionPanel id="detail-work" title="The work" note={`${KIND_LABELS[report.kind]} · ${report.workDate} · ${report.technicianName}`}>
        <dl className="grid gap-3 text-body-md sm:grid-cols-2">
          <div><dt className="text-label-sm text-ink-2">Client</dt><dd>{report.clientName}</dd></div>
          <div><dt className="text-label-sm text-ink-2">Site</dt><dd>{report.siteAddress ?? "Not given"}</dd></div>
        </dl>
        {report.summary && <p className="mt-4 text-body-md font-medium">{report.summary}</p>}
        {report.description && <p className="mt-2 whitespace-pre-wrap text-body-md text-ink-2">{report.description}</p>}
      </SectionPanel>
      {report.units.map((unit, index) => {
        const progress = checklistProgress(unit.items);
        return (
          <SectionPanel key={index} id={`detail-unit-${index}`} title={[unit.tag, unit.type].filter(Boolean).join(" · ")} note={`${progress.answered} of ${progress.total} checks answered`}>
            <ul className="flex flex-col gap-2 text-body-md">
              {unit.items.map((item, itemIndex) => (
                <li key={itemIndex} className="flex flex-col gap-0.5">
                  <span>{item.description} <strong className="font-semibold">· {item.result ? RESULT_TEXT[item.result] : "Not answered"}</strong></span>
                  {item.note && <span className="text-label-sm text-ink-2">{item.result === "needs_work" ? `Work needed: ${item.note}` : item.note}</span>}
                </li>
              ))}
            </ul>
            {photos.some((photo) => photo.unitId === unit.id) && (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Photos">
                {photos.filter((photo) => photo.unitId === unit.id).map((photo) => (
                  <li key={photo.id} className="flex flex-col gap-1">
                    {photo.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo.url} alt={photo.caption || `Photo ${photo.position + 1}`} className="aspect-[4/3] w-full rounded-control object-cover" loading="lazy" />
                    ) : (
                      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-control bg-board text-label-sm text-ink-2">Photo not available</div>
                    )}
                    {photo.caption && <span className="text-label-sm text-ink-2">{photo.caption}</span>}
                  </li>
                ))}
              </ul>
            )}
          </SectionPanel>
        );
      })}
      {report.recommendedWork.length > 0 && (
        <SectionPanel id="detail-recommended" title="Recommended work">
          <ul className="list-disc pl-5 text-body-md">{report.recommendedWork.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </SectionPanel>
      )}
    </div>
  );
}
