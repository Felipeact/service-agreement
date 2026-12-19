"use client";

import { useRef, useState } from "react";
import type { CustomerSummary, MemberRole } from "@/application/ports";
import { canWriteRecords } from "@/components/records/state";
import { DataTable, type DataColumn } from "@/components/redesign/data-table";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { LinkButton } from "@/components/ui/link-button";
import { Spot } from "@/components/ui/illustrations";
import { Icon } from "@/components/ui/icons";
import { formatCad } from "@/lib/money";
import { filterCustomers } from "./filter";

type StatusTab = "all" | "active" | "inactive";
const STATUS_TABS: { key: StatusTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
];

type CustomersViewProps = {
  customers: CustomerSummary[];
  initialQuery?: string;
  /** Decides whether New customer shows; without a role the screen is read-only. */
  role?: MemberRole;
  /** `?show=inactive`: list deactivated customers too (deactivation door 8). */
  showInactive?: boolean;
};

/** The Customers page body: header with a count and search, then one row per customer. */
export function CustomersView({ customers, initialQuery = "", role, showInactive = false }: CustomersViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState<StatusTab>(showInactive ? "all" : "active");
  const searchRef = useRef<HTMLInputElement>(null);
  const listed = customers.filter((customer) => status === "all" || customer.active === (status === "active"));
  const shown = filterCustomers(listed, query);
  const newCustomer = role && canWriteRecords(role) && (
    <LinkButton href="/customers/new" variant="primary">
      <Icon name="plus" className="size-4" />
      New customer
    </LinkButton>
  );

  function clearSearch() {
    setQuery("");
    searchRef.current?.focus();
  }

  const activeCount = customers.filter((customer) => customer.active).length;
  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Status" className="seg">
        {STATUS_TABS.map((tab) => (
          <button key={tab.key} type="button" aria-pressed={status === tab.key} onClick={() => setStatus(tab.key)}>
            {tab.label}
          </button>
        ))}
      </div>
      <label className="block w-full sm:w-[260px]">
        <span className="sr-only">Search customers</span>
        <input ref={searchRef} type="search" className="in" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customers" />
      </label>
    </div>
  );

  return (
    <>
      <PageHeader title="Customers" subtitle={`${activeCount} ${activeCount === 1 ? "customer" : "customers"}`} action={newCustomer || undefined} />

      {customers.length === 0 ? (
        <EmptyPanel title="No customers yet" text="Customers appear here once they are added or imported." art={<Spot kind="people" />}>
          {newCustomer}
        </EmptyPanel>
      ) : (
        <section aria-labelledby="customers-all" className="box">
          <header>
            <div>
              <h2 id="customers-all">All customers</h2>
            </div>
            {filters}
          </header>
          {listed.length === 0 ? (
            <p className="in-box text-[14px] text-[var(--ink3)]">{status === "inactive" ? "No inactive customers." : "No active customers."}</p>
          ) : shown.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px] text-[var(--ink3)]">
              {`No customers match "${query}"`}
              <Button onClick={clearSearch}>Clear search</Button>
            </div>
          ) : (
            <DataTable
              label="Customers"
              columns={COLUMNS}
              rows={shown}
              rowKey={(customer) => customer.id}
              href={(customer) => `/customers/${customer.id}`}
            />
          )}
        </section>
      )}
    </>
  );
}

const COLUMNS: DataColumn<CustomerSummary>[] = [
  {
    label: "Customer",
    cell: (customer) => (
      <>
        <div className="t">{customer.name}</div>
        <div className="s">{customer.active ? customer.primaryContact ?? "No contact yet" : "Inactive"}</div>
      </>
    ),
  },
  { label: "Sites", num: true, hideSmall: true, cell: (customer) => customer.siteCount },
  { label: "Agreements", num: true, hideSmall: true, cell: (customer) => customer.agreementCount },
  { label: "Signed per year", num: true, cell: (customer) => (customer.annualCents ? formatCad(customer.annualCents) : <span className="s">None</span>) },
];
