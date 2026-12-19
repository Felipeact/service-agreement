"use client";

import { useState } from "react";
import Link from "next/link";
import type { ReportSummary } from "@/application/ports";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber } from "@/domain/technical-reports";
import { BULK_PDF_MAX } from "@/domain/technical-reports/list";

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" });
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");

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
    <section aria-labelledby="reports-box" className="box">
      <header>
        <div>
          <h2 id="reports-box">Reports</h2>
        </div>
        {canExport && picked.length > 0 && (
          <div role="region" aria-label="Selected reports" className="flex flex-wrap items-center gap-2">
            <p className="m-0 text-[14px] font-semibold">
              {picked.length} selected{isFull ? ` (most at once: ${BULK_PDF_MAX})` : ""}
            </p>
            <a href={`/technical-reports/pdfs?ids=${picked.join(",")}`} download className="btn dark sm">
              Download {picked.length === 1 ? "PDF" : `${picked.length} PDFs`}
            </a>
            <button type="button" onClick={() => setPicked([])} className="btn white sm">
              Clear
            </button>
          </div>
        )}
      </header>
      <div className="scroll">
        <table className="tbl stack">
          <caption className="sr-only">Reports, newest work first</caption>
          <thead>
            <tr>
              {canExport && (
                <th scope="col" className="w-12 !pr-0">
                  <label className="grid size-11 cursor-pointer place-items-center lg:size-9">
                    <input type="checkbox" checked={isAll} disabled={pickable.length === 0} onChange={toggleAll} aria-label="Select every finished report on this page" className="size-4 accent-[var(--ink)]" />
                  </label>
                </th>
              )}
              <th scope="col">Report</th>
              <th scope="col">Tech</th>
              <th scope="col">Date</th>
              <th scope="col" className="num">
                Status
              </th>
              {canExport && (
                <th scope="col" className="num">
                  <span className="sr-only">Download</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {reports.map((report) => {
              const isDraft = report.status === "draft";
              const number = `${formatReportNumber(report.number)}${report.version > 1 ? ` v${report.version}` : ""}`;
              return (
                <tr key={report.id} className={`linked ${picked.includes(report.id) ? "bg-[var(--soft)]" : ""}`}>
                  {canExport && (
                    <td className="hide-s !pr-0">
                      {!isDraft && (
                        <label className="grid size-11 cursor-pointer place-items-center lg:size-9">
                          <input type="checkbox" checked={picked.includes(report.id)} disabled={isFull && !picked.includes(report.id)} onChange={() => toggle(report.id)} aria-label={`Select ${number}`} className="size-4 accent-[var(--ink)]" />
                        </label>
                      )}
                    </td>
                  )}
                  <td>
                    <Link href={`/technical-reports/${report.id}`} className="row-link">
                      <div className="t">{report.clientName}</div>
                      <div className="s">{`${number} · ${KIND_LABELS[report.kind]} · ${report.unitCount} ${report.unitCount === 1 ? "unit" : "units"}`}</div>
                      {report.siteAddress && <div className="s">{report.siteAddress}</div>}
                    </Link>
                  </td>
                  <td className="hide-s">
                    <span className="avatar !size-7 !text-[11px]" title={report.authorName}>
                      {initials(report.authorName)}
                    </span>
                    <span className="sr-only">{report.authorName}</span>
                  </td>
                  <td className="hide-s">
                    <span className="s tabular-nums">{date.format(new Date(report.workDate))}</span>
                  </td>
                  <td className="num">
                    <span className={`pill ${isDraft ? "warn" : "ok"}`}>{STATUS_LABELS[report.status]}</span>
                  </td>
                  {canExport && (
                    <td className="num hide-s">
                      {!isDraft && (
                        <a href={`/technical-reports/${report.id}/pdf`} download aria-label={`Download the PDF of ${number}`} className="btn white sm">
                          PDF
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
    </section>
  );
}
