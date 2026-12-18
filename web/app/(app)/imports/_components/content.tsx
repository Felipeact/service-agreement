import Link from "next/link";
import type { ReactNode } from "react";
import type { ImportHistoryRow } from "@/application/ports";
import { IMPORT_STATUS_FILTERS, type ImportFilter } from "@/domain/imports";
import { DataTable, type DataColumn } from "@/components/redesign/data-table";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { Spot } from "@/components/ui/illustrations";
import { FilterChips, type Chip } from "@/components/ui/list-panel";
import { DEFAULT_ITEM_WORDS, itemText, type ItemWords } from "@/domain/org-settings";
import { ATTENTION, date, outcomeLine, REVIEWABLE, STATUS_LABELS } from "@/components/imports/job-list";

const FILTER_LABELS: Record<(typeof IMPORT_STATUS_FILTERS)[number], string> = {
  attention: "Needs attention",
  uploaded: STATUS_LABELS.uploaded,
  parsed: STATUS_LABELS.parsed,
  unreadable: STATUS_LABELS.unreadable,
  extracting: STATUS_LABELS.extracting,
  extracted: STATUS_LABELS.extracted,
  committed: STATUS_LABELS.committed,
};

type Props = {
  rows: ImportHistoryRow[];
  /** Offered in the site filter, inactive sites included: their jobs stay listed. */
  sites: { id: string; name: string; customer: string }[];
  filter: ImportFilter;
  /** The drop banner for writers, above the history. */
  banner?: ReactNode;
  words?: ItemWords;
};

/** `/imports` with the site kept and the status replaced. */
function importsHref(filter: ImportFilter, status?: ImportFilter["status"]): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (filter.siteId) params.set("site", filter.siteId);
  const query = params.toString();
  return query ? `/imports?${query}` : "/imports";
}

/** The Imports page body: header with a count, the filters, then one row per import job (imports-page S1, S2). */
export function ImportHistoryView({ rows, sites, filter, banner, words = DEFAULT_ITEM_WORDS }: Props) {
  const filtered = Boolean(filter.status || filter.siteId);
  const chips: Chip[] = [
    { label: "All", href: importsHref(filter), active: !filter.status },
    ...IMPORT_STATUS_FILTERS.map((status): Chip => ({ label: FILTER_LABELS[status], href: importsHref(filter, status), active: filter.status === status })),
  ];

  const columns: DataColumn<ImportHistoryRow>[] = [
    {
      label: "File",
      cell: (job) => (
        <>
          <div className="t break-all">{job.originalName}</div>
          <div className="s">{`${job.uploadedBy ?? "Former member"} · ${date.format(job.createdAt)}`}</div>
        </>
      ),
    },
    {
      label: "Site",
      hideSmall: true,
      cell: (job) => (
        <>
          <Link href={`/sites/${job.site.id}`} className="hover:underline">
            {job.site.name}
          </Link>
          <div className="s">
            <Link href={`/customers/${job.customer.id}`} className="hover:underline">
              {job.customer.name}
            </Link>
          </div>
        </>
      ),
    },
    {
      label: "Status",
      cell: (job) => <span className={`pill ${ATTENTION.has(job.status) ? "warn" : job.status === "committed" ? "ok" : "gray"}`}>{STATUS_LABELS[job.status]}</span>,
    },
    {
      label: "Rows",
      num: true,
      cell: (job) => {
        const found = job.extraction?.status === "extracted" ? job.extraction : null;
        if (!found) {
          const line = outcomeLine(job);
          return <span className="s">{line ? itemText(line, words) : "Not read yet"}</span>;
        }
        const recognized = Math.max(0, found.rows - found.unmatched);
        return (
          <>
            <div className="t">{found.rows}</div>
            <div className="s">{`${recognized} recognized · ${found.unmatched} flagged`}</div>
          </>
        );
      },
    },
  ];
  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <FilterChips label="Filter by status" chips={chips} />
      <form method="get" action="/imports" className="flex flex-wrap items-center gap-2">
        {filter.status && <input type="hidden" name="status" value={filter.status} />}
        <label className="block">
          <span className="sr-only">Site</span>
          <select id="site" name="site" className="in" defaultValue={filter.siteId ?? ""}>
            <option value="">All sites</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {`${site.customer} · ${site.name}`}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn white sm">
          Apply filters
        </button>
        {filtered && (
          <Link href="/imports" className="btn white sm">
            Clear filters
          </Link>
        )}
      </form>
    </div>
  );

  return (
    <>
      <PageHeader title="Imports" subtitle={`${rows.length} ${rows.length === 1 ? "import" : "imports"}${filtered ? " in this view" : ""}`} />

      {banner}

      {rows.length === 0 && !filtered ? (
        <EmptyPanel title="No imports yet" text={itemText("Equipment lists you upload to a site appear here.", words)} art={<Spot kind="sheet" />}>
          <Link href="/sites" className="btn white sm">
            {`Go to Sites & ${words.plural}`}
          </Link>
        </EmptyPanel>
      ) : (
        <section aria-labelledby="imports-recent" className="box">
          <header>
            <div>
              <h2 id="imports-recent">Recent imports</h2>
            </div>
            {filters}
          </header>
          {rows.length === 0 ? (
            <p className="in-box text-[14px] text-[var(--ink3)]">No imports match these filters. Try a different status or site, or clear the filters.</p>
          ) : (
            <DataTable
              label="Imports"
              columns={columns}
              rows={rows}
              rowKey={(job) => job.id}
              href={(job) => (REVIEWABLE.has(job.status) ? `/imports/${job.id}` : `/sites/${job.site.id}/import`)}
              linkLabel={(job) => `${REVIEWABLE.has(job.status) ? "Review rows" : "Open on site"}: ${job.originalName}`}
            />
          )}
        </section>
      )}
    </>
  );
}
