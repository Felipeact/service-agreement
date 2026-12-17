"use client";

import { useEffect, useRef, useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { KIND_LABELS, REPORT_KINDS } from "@/domain/technical-reports";
import type { ReportFilter } from "@/domain/technical-reports/list";

/** One filter that is on, with the address of the list without it. */
export type ActiveFilter = { label: string; removeHref: string };

type Props = {
  filter: ReportFilter;
  /** The technicians to choose from; the filter shows only for a manager with more than one. */
  authors: string[];
  canManage: boolean;
  active: ActiveFilter[];
  clearHref: string;
};

/** How long the search waits after the last key before it narrows the list. */
const SEARCH_DELAY_MS = 350;

/**
 * Search, type and technician for the reports list. A choice applies at once and the search follows typing, through the address
 * (`next/form`, so the page stays a Server Component and the result can be shared or bookmarked). Without JavaScript it is a plain
 * form: Enter in the search applies everything. Filters that are on show as chips, each removable on its own.
 */
export function ReportFilters({ filter, authors, canManage, active, clearHref }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  // The fields are uncontrolled, so a chip or a tab that changes the address brings them back in line. A field being used is left alone.
  useEffect(() => {
    const fields = form.current?.elements;
    if (!fields) return;
    const values: Record<string, string> = { q: filter.q, kind: filter.kind ?? "", author: filter.author ?? "", from: filter.from ?? "", to: filter.to ?? "" };
    for (const [name, value] of Object.entries(values)) {
      const field = fields.namedItem(name);
      if ((field instanceof HTMLInputElement || field instanceof HTMLSelectElement) && field !== document.activeElement && field.value !== value) field.value = value;
    }
  }, [filter.q, filter.kind, filter.author, filter.from, filter.to]);

  const handleApply = () => form.current?.requestSubmit();
  // On a phone the type, technician and date fields fold behind one button, so the reports start near the top (SP-10). In the
  // installed app that button sits in the top bar, which presses this one.
  const moreOn = [filter.kind, filter.author, filter.from || filter.to].filter(Boolean).length;
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const handleType = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(handleApply, SEARCH_DELAY_MS);
  };

  return (
    <div className="flex flex-col gap-2.5">
      <Form ref={form} action="/technical-reports" replace scroll={false} role="search" aria-label="Filter reports" className="grid gap-3 md:grid-cols-2 xl:flex xl:items-end">
        {filter.tab !== "all" && <input type="hidden" name="status" value={filter.tab} />}
        <div className="flex flex-col gap-1.5 md:col-span-2 xl:flex-1">
          <label htmlFor="report-search" className="text-body-md font-medium text-ink max-lg:sr-only">Search</label>
          <div className="flex gap-2">
            <SearchInput id="report-search" name="q" label="Search reports" defaultValue={filter.q} placeholder="Client, site, technician or report number" onChange={handleType} className="min-w-0 flex-1 lg:[&_input]:h-10" />
            <button type="button" id="report-filters-toggle" onClick={() => setIsMoreOpen((was) => !was)} aria-expanded={isMoreOpen} aria-controls="report-more-filters" className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border px-3 text-body-md font-semibold lg:hidden [[data-field-app]_&]:max-lg:hidden ${moreOn > 0 ? "border-action bg-action-tint text-action" : "border-field bg-surface text-ink"}`}>
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Filters{moreOn > 0 ? ` (${moreOn})` : ""}
            </button>
          </div>
        </div>
        <div id="report-more-filters" className={isMoreOpen ? "contents" : "contents max-lg:hidden"}>
        <Select id="report-kind" name="kind" label="Type" defaultValue={filter.kind ?? ""} onChange={handleApply} className="xl:w-48">
          <option value="">All types</option>
          {REPORT_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
        </Select>
        {canManage && authors.length > 1 && (
          <Select id="report-author" name="author" label="Technician" defaultValue={filter.author ?? ""} onChange={handleApply} className="xl:w-48">
            <option value="">All technicians</option>
            {authors.map((name) => <option key={name} value={name}>{name}</option>)}
          </Select>
        )}
        <fieldset className="flex flex-col gap-1.5 md:col-span-2 xl:col-span-1">
          <legend className="mb-1.5 text-body-md font-medium text-ink">Work date</legend>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" name="from" aria-label="From" defaultValue={filter.from ?? ""} max={filter.to ?? undefined} onChange={handleApply} className="h-11 rounded-control border border-field bg-surface px-2 text-body-md text-ink lg:h-10" />
            <input type="date" name="to" aria-label="To" defaultValue={filter.to ?? ""} min={filter.from ?? undefined} onChange={handleApply} className="h-11 rounded-control border border-field bg-surface px-2 text-body-md text-ink lg:h-10" />
          </div>
        </fieldset>
        </div>
      </Form>
      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Filters on">
          {active.map((chip) => (
            <Link key={chip.label} href={chip.removeHref} replace scroll={false} aria-label={`Remove filter: ${chip.label}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-pill-in-progress-border bg-pill-in-progress pr-2.5 pl-3 text-body-md font-medium text-pill-in-progress-ink hover:border-action lg:min-h-8">
              {chip.label}
              <X aria-hidden="true" className="size-3.5" />
            </Link>
          ))}
          <Link href={clearHref} replace scroll={false} className="inline-flex min-h-11 items-center px-2 text-body-md font-semibold text-action hover:underline lg:min-h-8">Clear all</Link>
        </div>
      )}
    </div>
  );
}
