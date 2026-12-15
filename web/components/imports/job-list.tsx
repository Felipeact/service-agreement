import Link from "next/link";
import type { ImportJobStatus, ImportJobView } from "@/application/ports";
import { DEFAULT_ITEM_WORDS, itemText, type ItemWords } from "@/domain/org-settings";
import { committedSummary, extractionSummary, formatFileSize, READ_ERROR_MESSAGES, readSummary } from "@/domain/imports";
import { StatusPill } from "@/components/ui/status-pill";
import { DiscardControl } from "./discard-control";
import { ExtractControl } from "./extract-control";
import { ReadFileControl } from "./read-file-control";
import type { DiscardState, ExtractState, ReadState } from "./state";

export const STATUS_LABELS: Record<ImportJobStatus, string> = {
  uploaded: "Uploaded",
  uploading: "Upload not finished",
  parsed: "Read",
  unreadable: "Can't read",
  extracting: "Extracting",
  extracted: "Extracted",
  committed: "Added to site",
};

/** Jobs whose rows can be opened in the review grid. */
export const REVIEWABLE = new Set<ImportJobStatus>(["extracted", "committed"]);

export const ATTENTION = new Set<ImportJobStatus>(["uploading", "unreadable"]);

export const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });

/** What the read found, or why it could not read the file; nothing before a read. */
export function outcomeLine(job: ImportJobView): string | null {
  if (job.committed) return committedSummary(job.committed.added, job.committed.skipped);
  if (job.extraction?.status === "extracting") return `${job.extraction.cursor} of ${job.extraction.total}`;
  if (job.extraction?.status === "extracted") return extractionSummary(job.extraction.rows, job.extraction.unmatched);
  if (job.outcome?.status === "parsed") return readSummary(job.outcome.tables, job.outcome.rows);
  if (job.outcome?.status === "unreadable") return READ_ERROR_MESSAGES[job.outcome.reason];
  return null;
}

type ImportJobListProps = {
  jobs: ImportJobView[];
  /** The discard action per job; absent for members who may not write, so no Discard shows. */
  discard?: (jobId: string) => () => Promise<DiscardState>;
  /** The read action per job; absent for members who may not write, so no "Read file" shows. */
  read?: (jobId: string) => () => Promise<ReadState>;
  /** The extract action; absent for members who may not write, so no "Extract equipment" shows. */
  extract?: (jobId: string) => Promise<ExtractState>;
  words?: ItemWords;
};

/** A site's import jobs, in the order given (newest first). */
export function ImportJobList({ jobs, discard, read, extract, words = DEFAULT_ITEM_WORDS }: ImportJobListProps) {
  if (jobs.length === 0) {
    return <p className="rounded-panel border border-hairline bg-surface shadow-card px-4 py-8 text-center text-body-md text-ink-2">{itemText("No equipment lists imported yet", words)}</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-hairline rounded-panel border border-hairline bg-surface shadow-card">
      {jobs.map((job) => {
        const found = outcomeLine(job);
        const line = found && itemText(found, words);
        return (
          <li key={job.id} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-body-md font-semibold break-all">{job.originalName}</p>
              <StatusPill tone={ATTENTION.has(job.status) ? "attention" : "neutral"} label={STATUS_LABELS[job.status]} />
            </div>
            <p className="text-body-md text-ink-2">
              {formatFileSize(job.sizeBytes)} · {job.uploadedBy ?? "Former member"} · {date.format(job.createdAt)}
            </p>
            {line && <p className="text-body-md text-ink">{line}</p>}
            {read && job.status === "uploaded" && <ReadFileControl action={read(job.id)} />}
            {extract && (job.status === "parsed" || job.status === "extracting") && (
              <ExtractControl jobId={job.id} extract={extract} resume={job.status === "extracting"} />
            )}
            {REVIEWABLE.has(job.status) && (
              <Link href={`/imports/${job.id}`} className="inline-flex min-h-11 items-center self-start text-body-md font-medium text-action lg:min-h-0">
                Review rows
              </Link>
            )}
            {discard && job.status !== "committed" && <DiscardControl name={job.originalName} action={discard(job.id)} />}
          </li>
        );
      })}
    </ul>
  );
}
