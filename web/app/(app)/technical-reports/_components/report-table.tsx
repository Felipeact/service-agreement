"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, FileText, X } from "lucide-react";
import type { ReportSummary } from "@/application/ports";
import { StatusPill } from "@/components/ui/status-pill";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber } from "@/domain/technical-reports";
import { BULK_PDF_MAX } from "@/domain/technical-reports/list";

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" });
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");

const CELL = "px-4 py-2 max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-3 max-md:py-1 md:py-3";
const LABEL = "text-label-sm text-ink-2 md:hidden";

/**
 * One page of reports. Owners and admins can tick sent reports and download their PDFs in one zip (drafts have no PDF), or one PDF
 * from its row. On a phone each row is a stacked card. Rows open the report by its number; nothing depends on hover.
 */
export function ReportTable({ reports, canExport }: { reports: ReportSummary[]; canExport: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const pickable = reports.filter((report) => report.status !== "draft");
  const isAll = pickable.length > 0 && pickable.every((report) => picked.includes(report.id));
  const isFull = picked.length >= BULK_PDF_MAX;

  const toggle = (id: string) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : current.length >= BULK_PDF_MAX ? current : [...current, id]));
  const toggleAll = () => setPicked(isAll ? [] : pickable.slice(0, BULK_PDF_MAX).map((report) => report.id));

  return (
    <div className="flex flex-col gap-2">
      {canExport && picked.length > 0 && (
        <div role="region" aria-label="Selected reports" className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-card border border-action/30 bg-action-tint p-2 pl-4 shadow-card lg:top-3">
          <p className="mr-auto text-body-md font-semibold text-action-press">{picked.length} selected{isFull ? ` (most at once: ${BULK_PDF_MAX})` : ""}</p>
          <a href={`/technical-reports/pdfs?ids=${picked.join(",")}`} download className="inline-flex min-h-11 items-center gap-2 rounded-control bg-action px-4 text-body-md font-semibold text-white hover:bg-action-hover lg:min-h-9">
            <FileText aria-hidden="true" className="size-4" />Download {picked.length === 1 ? "PDF" : `${picked.length} PDFs`}
          </a>
          <button type="button" onClick={() => setPicked([])} className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-body-md font-semibold text-ink-nav hover:bg-surface lg:min-h-9"><X aria-hidden="true" className="size-4" />Clear</button>
        </div>
      )}
      <div className="overflow-hidden rounded-card border border-hairline bg-surface">
        <table className="w-full text-left text-body-md">
          <caption className="sr-only">Reports, newest work first</caption>
          <thead className="max-md:sr-only">
            <tr className="border-b border-hairline bg-ground text-label-sm text-ink-2">
              {canExport && (
                <th scope="col" className="w-12 pl-2">
                  <label className="grid size-11 cursor-pointer place-items-center lg:size-9">
                    <input type="checkbox" checked={isAll} disabled={pickable.length === 0} onChange={toggleAll} aria-label="Select every finished report on this page" className="size-4 accent-action" />
                  </label>
                </th>
              )}
              {["Report", "Technician", "Client and site", "Type", "Units", "Status"].map((name) => <th key={name} scope="col" className="px-4 py-2.5 font-semibold">{name}</th>)}
              {canExport && <th scope="col" className="px-4 py-2.5"><span className="sr-only">Download</span></th>}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {reports.map((report) => {
              const isDraft = report.status === "draft";
              const number = `${formatReportNumber(report.number)}${report.version > 1 ? ` v${report.version}` : ""}`;
              return (
                <tr key={report.id} className={`border-b border-hairline last:border-0 max-md:relative max-md:block max-md:py-2 ${picked.includes(report.id) ? "bg-action-tint/60" : "hover:bg-ground"}`}>
                  {canExport && (
                    <td className="pl-2 max-md:absolute max-md:top-2 max-md:right-2">
                      {!isDraft && (
                        <label className="grid size-11 cursor-pointer place-items-center lg:size-9">
                          <input type="checkbox" checked={picked.includes(report.id)} disabled={isFull && !picked.includes(report.id)} onChange={() => toggle(report.id)} aria-label={`Select ${number}`} className="size-4 accent-action" />
                        </label>
                      )}
                    </td>
                  )}
                  <td className={CELL}>
                    <span className="flex flex-col">
                      <Link href={`/technical-reports/${report.id}`} className="inline-flex min-h-11 items-center font-display text-body-md font-bold text-action hover:underline md:min-h-0">{number}</Link>
                      <span className="text-label-sm text-ink-2 tabular-nums">{date.format(new Date(report.workDate))}</span>
                    </span>
                  </td>
                  <td className={CELL}>
                    <span className={LABEL}>Technician</span>
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-action-tint text-label-sm font-bold text-action-press">{initials(report.authorName)}</span>
                      {report.authorName}
                    </span>
                  </td>
                  <td className={CELL}><span className={LABEL}>Client</span><span className="min-w-0 md:block"><span className="block truncate font-semibold">{report.clientName}</span>{report.siteAddress && <span className="block truncate text-label-sm text-ink-2">{report.siteAddress}</span>}</span></td>
                  <td className={CELL}><span className={LABEL}>Type</span>{KIND_LABELS[report.kind]}</td>
                  <td className={`${CELL} tabular-nums`}><span className={LABEL}>Units</span>{report.unitCount}</td>
                  <td className={CELL}><span className={LABEL}>Status</span><StatusPill label={STATUS_LABELS[report.status]} tone={isDraft ? "attention" : "neutral"} /></td>
                  {canExport && (
                    <td className={`${CELL} md:text-right`}>
                      {!isDraft && (
                        <a href={`/technical-reports/${report.id}/pdf`} download aria-label={`Download the PDF of ${number}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-field px-3 text-body-md font-semibold text-ink hover:bg-board md:min-h-9">
                          <Download aria-hidden="true" className="size-4" />PDF
                        </a>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
