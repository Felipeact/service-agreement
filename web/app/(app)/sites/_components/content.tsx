"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CustomerSummary, SiteListRow } from "@/application/ports";
import type { SiteFilter } from "@/domain/records";
import { DataTable, type DataColumn } from "@/components/redesign/data-table";
import { statusLabel } from "@/domain/agreement";
import { pipelineStage, type PipelineStage } from "@/domain/pipeline";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { Spot } from "@/components/ui/illustrations";
import { useItemWords } from "@/components/shell/item-words";

type Segment = "all" | "live" | "none";

const SEGMENTS: { value: Segment; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "With a live agreement" },
  { value: "none", label: "No live agreement" },
];

type Props = {
  rows: SiteListRow[];
  /** Offered in the customer filter. */
  customers: CustomerSummary[];
  filter: SiteFilter;
};

/** `/sites` with the filter's text and customer kept, and `show=inactive` set or not. */
function sitesHref(filter: SiteFilter, showInactive: boolean): string {
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (filter.customerId) params.set("customer", filter.customerId);
  if (showInactive) params.set("show", "inactive");
  const query = params.toString();
  return query ? `/sites?${query}` : "/sites";
}

/** Equipment types named on a row before the rest collapse into "+n more". */
const EQUIPMENT_SHOWN = 3;

/** The mockup's pill tone for each pipeline stage. */
const PILL_TONE: Record<PipelineStage | "none", string> = { in_progress: "blue", sent: "violet", accepted: "warn", completed: "ok", refused: "bad", none: "gray" };

/** The equipment types on a site in one quiet line ("RTU ×4 · EF ×2 · +1 more"). */
function equipmentLine(row: SiteListRow, plural: string): string {
  if (row.equipment.length === 0) return `No ${plural}`;
  const named = row.equipment.slice(0, EQUIPMENT_SHOWN).map((type) => `${type.code} ×${type.count}`);
  const rest = row.equipment.length - EQUIPMENT_SHOWN;
  return [...named, ...(rest > 0 ? [`+${rest} more`] : [])].join(" · ");
}

/**
 * The Sites & equipment page body, laid out like Agreements: a header, four summary cards, a segmented control beside the
 * customer picker and a search, then one row per site (sites-page S1, S2). The customer and inactive filters live in the
 * URL (the picker navigates on change); the segment and the search narrow the rows on the page.
 */
export function SitesListView({ rows, customers, filter }: Props) {
  const words = useItemWords();
  const router = useRouter();
  const [query, setQuery] = useState(filter.q ?? "");
  const [segment, setSegment] = useState<Segment>("all");
  const showing = Boolean(filter.showInactive);
  const filtered = Boolean(filter.q || filter.customerId);

  const needle = query.trim().toLowerCase();
  const shown = rows
    .filter((row) => (segment === "live" ? Boolean(row.liveAgreement) : segment === "none" ? !row.liveAgreement : true))
    .filter((row) => !needle || [row.name, row.address ?? "", row.customer].some((text) => text.toLowerCase().includes(needle)));

  const assetTotal = rows.reduce((sum, row) => sum + row.assetCount, 0);
  const columns: DataColumn<SiteListRow>[] = [
    {
      label: "Site",
      cell: (row) => (
        <>
          <div className="t">
            {row.name}
            {!row.active && <span className="pill gray ml-2">Inactive</span>}
          </div>
          {row.address && <div className="s">{row.address}</div>}
        </>
      ),
    },
    {
      label: "Customer",
      hideSmall: true,
      cell: (row) => (
        <Link href={`/customers/${row.customerId}`} className="hover:underline">
          {row.customer}
        </Link>
      ),
    },
    {
      label: "Live agreement",
      hideSmall: true,
      cell: (row) =>
        row.liveAgreement ? (
          <span className="flex flex-wrap items-center gap-2">
            <Link href={`/agreements/${row.liveAgreement.id}`} className="font-semibold hover:underline">
              {row.liveAgreement.number}
            </Link>
            <span className={`pill ${PILL_TONE[pipelineStage(row.liveAgreement.status) ?? "none"]}`}>{statusLabel(row.liveAgreement.status)}</span>
          </span>
        ) : (
          <span className="s">None</span>
        ),
    },
    {
      label: words.Plural,
      num: true,
      cell: (row) => (
        <>
          <div className="t">{row.assetCount}</div>
          <div className="s">{equipmentLine(row, words.plural)}</div>
        </>
      ),
    },
  ];
  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Filter by agreement" className="seg max-w-full overflow-x-auto [scrollbar-width:none]">
        {SEGMENTS.map((item) => (
          <button key={item.value} type="button" aria-pressed={segment === item.value} onClick={() => setSegment(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
      <label className="block w-full sm:w-auto">
        <span className="sr-only">Customer</span>
        <select
          id="customer"
          className="in"
          value={filter.customerId ?? ""}
          onChange={(event) => router.push(sitesHref({ ...filter, q: query.trim() || undefined, customerId: event.target.value || undefined }, showing))}
        >
          <option value="">All customers</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </select>
      </label>
      <Link href={sitesHref(filter, !showing)} aria-current={showing ? "true" : undefined} className="btn white sm">
        {showing ? "Hide inactive" : "Show inactive"}
      </Link>
      <label className="block w-full sm:w-[220px]">
        <span className="sr-only">Search sites</span>
        <input type="search" className="in" placeholder="Search sites" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
    </div>
  );

  return (
    <>
      <PageHeader title={`Sites & ${words.plural}`} subtitle={`${rows.length} ${rows.length === 1 ? "site" : "sites"}, ${assetTotal} ${assetTotal === 1 ? words.singular : words.plural}`} />

      {rows.length === 0 && !filtered ? (
        <EmptyPanel title="No sites yet" text="Sites you add to a customer appear here." art={<Spot kind="pin" />}>
          <Link href="/customers" className="btn white sm">
            Go to Customers
          </Link>
        </EmptyPanel>
      ) : (
        <section aria-labelledby="sites-all" className="box">
          <header>
            <div>
              <h2 id="sites-all">All sites</h2>
            </div>
            {filters}
          </header>
          {rows.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px] text-[var(--ink3)]">
              No sites match these filters.
              <Link href={sitesHref({}, showing)} className="btn white sm">
                Clear filters
              </Link>
            </div>
          ) : shown.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px] text-[var(--ink3)]">
              {needle ? `No sites match "${query}"` : "No sites in this view"}
              <Button
                onClick={() => {
                  setQuery("");
                  setSegment("all");
                }}
              >
                Show every site
              </Button>
            </div>
          ) : (
            <DataTable label="Sites" columns={columns} rows={shown} rowKey={(row) => row.id} href={(row) => `/sites/${row.id}`} />
          )}
        </section>
      )}
    </>
  );
}
