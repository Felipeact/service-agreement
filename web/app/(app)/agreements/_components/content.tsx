"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { AgreementListRow, MemberRole } from "@/application/ports";
import { statusLabel, STATUS_FILTER_VALUES, type AgreementFilter, type StatusFilterValue } from "@/domain/agreement";
import { followUpLabel, isClosedStage, pipelineStage, STAGE_LABELS, type PipelineStage } from "@/domain/pipeline";
import { canWriteRecords } from "@/components/records/state";
import { DataTable, type DataColumn } from "@/components/redesign/data-table";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { Spot } from "@/components/ui/illustrations";
import { useItemWords } from "@/components/shell/item-words";
import { itemText } from "@/domain/org-settings";
import { formatCad } from "@/lib/money";

/** Agreements on one page of the list; the status tabs and the search still work across all of them. */
export const PAGE_SIZE = 25;

/** The mockup's pill tone for each pipeline stage. */
const PILL_TONE: Record<PipelineStage | "none", string> = { in_progress: "blue", sent: "violet", accepted: "warn", completed: "ok", refused: "bad", none: "gray" };

const FILTER_LABELS: Record<StatusFilterValue, string> = {
  in_progress: "In progress",
  sent: "Sent",
  accepted: "Accepted",
  completed: "Completed",
  refused: "Refused",
  expired: "Expired",
  withdrawn: "Withdrawn",
};

type Props = {
  rows: AgreementListRow[];
  /** The filter the page was opened with (`?status=`, `?site=`, `?expiring=1`); the page's own server-side narrowing. */
  filter: AgreementFilter;
  /** Decides whether New agreement shows; without a role the page is read-only. */
  role?: MemberRole;
  /** Replaces the plain New agreement link, e.g. with the dialog that starts one (the page supplies it for writers). */
  newAgreement?: ReactNode;
  /** The moment the ages are counted from. */
  now?: Date;
  /** How many agreements sit under each status tab ("All (6)"); the tabs show no number without it. */
  counts?: Partial<Record<"all" | StatusFilterValue, number>>;
};

/** `/agreements` with the filter's site kept; `status` and `expiring` are replaced by the arguments. */
function agreementsHref(filter: AgreementFilter, status?: StatusFilterValue, expiring = false): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (filter.siteId) params.set("site", filter.siteId);
  if (expiring) params.set("expiring", "1");
  const query = params.toString();
  return query ? `/agreements?${query}` : "/agreements";
}

const DAY_MS = 86_400_000;

/** Whole days since the agreement last changed. */
function ageDays(row: AgreementListRow, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(row.updatedAt)) / DAY_MS));
}

/**
 * The Agreements page body: a header, four summary cards, a segmented status filter beside the search, then one row per
 * agreement (agreements-page S1). The status and expiring filters are links, so the filter lives in the URL; the search
 * narrows the rows on the page.
 */
export function AgreementsListView({ rows, filter, role, newAgreement: newAgreementSlot, now = new Date(), counts }: Props) {
  const words = useItemWords();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const needle = query.trim().toLowerCase();
  const filtered = Boolean(filter.status || filter.siteId || filter.expiring);
  const matches = needle ? rows.filter((row) => [row.number ?? "", row.site, row.customer].some((text) => text.toLowerCase().includes(needle))) : rows;
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const at = Math.min(page, pages - 1);
  const shown = matches.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE);

  // An accepted agreement's stage also counts its contract (signed is Completed, declined is Refused), as the board and the
  // status tabs do; the row's `stage` carries that.
  const stageOf = (row: AgreementListRow): PipelineStage | null => (row.status === "accepted" ? row.stage : pipelineStage(row.status));
  /** The agreement's own status, unless its contract moved it to another stage. */
  const stageText = (row: AgreementListRow): string => {
    const stage = stageOf(row);
    return stage && stage !== pipelineStage(row.status) ? STAGE_LABELS[stage] : statusLabel(row.status);
  };
  const isStale = (row: AgreementListRow) => {
    const stage = stageOf(row);
    if (!stage || isClosedStage(stage)) return false;
    const attention = row.status === "changes_requested" ? "Changes requested" : undefined;
    return Boolean(attention) || followUpLabel({ stage, ageDays: ageDays(row, now) }) !== null;
  };
  const liveRows = rows.filter((row) => row.status !== "withdrawn" && row.status !== "expired" && row.status !== "refused");
  const liveCents = liveRows.reduce((sum, row) => sum + (row.annualCents ?? 0), 0);

  // The New agreement control is the dialog launcher the page supplies for writers; there is no page to link to.
  const canCreate = Boolean(role && canWriteRecords(role));
  const newAgreement = canCreate && newAgreementSlot;

  const hasList = rows.length > 0 && shown.length > 0;
  const segments: { key: "all" | StatusFilterValue; label: string; href: string; active: boolean }[] = [
    { key: "all" as const, label: "All", href: agreementsHref({ ...filter, status: undefined }, undefined, filter.expiring), active: !filter.status },
    ...STATUS_FILTER_VALUES.map((value) => ({ key: value, label: FILTER_LABELS[value], href: agreementsHref(filter, value, filter.expiring), active: filter.status === value })),
  ];

  const columns: DataColumn<AgreementListRow>[] = [
    {
      label: "Agreement",
      cell: (row) => (
        <>
          <div className="t">{row.site}</div>
          <div className="s">{`${row.number ?? "Draft"} · v${row.versionNo} · ${row.customer}`}</div>
        </>
      ),
    },
    {
      label: "Stage",
      cell: (row) => {
        const stage = stageOf(row);
        return <span className={`pill ${PILL_TONE[stage ?? "none"]}`}>{stageText(row)}</span>;
      },
    },
    {
      label: "Updated",
      hideSmall: true,
      cell: (row) => {
        const days = ageDays(row, now);
        return <span className={isStale(row) ? "s font-semibold text-[var(--bad)]" : "s"}>{days === 0 ? "today" : `${days} ${days === 1 ? "day" : "days"} ago`}</span>;
      },
    },
    { label: "Ends", hideSmall: true, cell: (row) => <span className="s">{row.termEnd ?? "Not set"}</span> },
    { label: "Per year", num: true, cell: (row) => (row.annualCents === null ? <span className="s">Unpriced</span> : formatCad(row.annualCents)) },
  ];

  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <nav aria-label="Filter by status" className="seg seg-links max-w-full overflow-x-auto [scrollbar-width:none]">
        {segments.map((segment) => (
          <Link key={segment.label} href={segment.href} aria-current={segment.active ? "true" : undefined}>
            {segment.label}
            {counts?.[segment.key] !== undefined && <span className="ml-1.5 text-[var(--ink3)]">{counts[segment.key]}</span>}
          </Link>
        ))}
      </nav>
      <Link href={agreementsHref(filter, filter.status, !filter.expiring)} aria-current={filter.expiring ? "true" : undefined} className={`btn sm ${filter.expiring ? "dark" : "white"}`}>
        Expiring soon
      </Link>
      <label className="block w-full sm:w-[240px]">
        <span className="sr-only">Search agreements</span>
        <input
          type="search"
          className="in"
          placeholder="Search agreements, sites, or customers"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
        />
      </label>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Agreements"
        subtitle={`${liveRows.length} ${liveRows.length === 1 ? "agreement" : "agreements"}, ${formatCad(liveCents)}/yr`}
        action={
          <>
            {rows.length > 0 && (
              <a href={agreementsHref(filter, filter.status, filter.expiring).replace("/agreements", "/agreements/export")} className="btn white sm" download>
                Export CSV
              </a>
            )}
            {newAgreement || undefined}
          </>
        }
      />

      {rows.length === 0 && !filtered ? (
        <EmptyPanel title="No agreements yet" text={itemText("Start with the customer's equipment list: add the customer and site, import the list, review the rows, then send a priced agreement.", words)} art={<Spot kind="clipboard" />}>
          {newAgreement}
        </EmptyPanel>
      ) : (
        <section aria-labelledby="agreements-all" className="box">
          <header>
            <div>
              <h2 id="agreements-all">All agreements</h2>
              {filter.siteId && (
                <p>
                  Showing one site.{" "}
                  <Link href={agreementsHref({ ...filter, siteId: undefined }, filter.status, filter.expiring)} className="font-semibold text-[var(--ink)] hover:underline">
                    Show every site
                  </Link>
                </p>
              )}
            </div>
            {filters}
          </header>
          {rows.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px] text-[var(--ink3)]">
              No agreements match these filters.
              <Link href="/agreements" className="btn white sm">
                Clear filters
              </Link>
            </div>
          ) : shown.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px] text-[var(--ink3)]">
              {`No agreements match "${query}"`}
              <Button onClick={() => setQuery("")}>Clear search</Button>
            </div>
          ) : (
            <>
              <DataTable label="Agreements" columns={columns} rows={shown} rowKey={(row) => row.id} href={(row) => `/agreements/${row.id}`} />
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-5 py-3 text-[13px] text-[var(--ink3)]">
                <span>
                  Showing <b className="text-[var(--ink)]">{pages > 1 ? `${at * PAGE_SIZE + 1}-${at * PAGE_SIZE + shown.length}` : shown.length}</b> of{" "}
                  <b className="text-[var(--ink)]">{needle ? matches.length : rows.length}</b> {(needle ? matches.length : rows.length) === 1 ? "agreement" : "agreements"}
                </span>
                {pages > 1 && (
                  <span className="flex items-center gap-2">
                    <Button onClick={() => setPage(at - 1)} disabled={at === 0}>
                      Previous
                    </Button>
                    <Button onClick={() => setPage(at + 1)} disabled={at >= pages - 1}>
                      Next
                    </Button>
                  </span>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
