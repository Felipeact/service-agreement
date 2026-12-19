"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { MemberRole, SiteView } from "@/application/ports";
import type { CreateAgreementState } from "@/components/agreements/state";
import { ShowInactiveToggle } from "@/components/records/show-inactive";
import { canWriteRecords } from "@/components/records/state";
import { useItemWords } from "@/components/shell/item-words";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { SectionPanel } from "@/components/ui/section-panel";
import { StatCard } from "@/components/ui/stat-card";
import { DataTable, type DataColumn } from "@/components/redesign/data-table";
import { statusLabel } from "@/domain/agreement";
import { itemVerb } from "@/domain/org-settings";
import { filterAssets, groupAssets } from "./assets";
import { NewAgreementControl } from "./new-agreement";

const value = (text: string | null) => text ?? "-";

type SiteRegisterViewProps = {
  site: SiteView;
  initialQuery?: string;
  /** Decides whether the edit and add controls show; without a role the register is read-only. */
  role?: MemberRole;
  /** `createAgreementAction` bound to this site; shown to writers while the site has no live agreement. */
  newAgreement?: () => Promise<CreateAgreementState>;
  /** `?show=inactive`: list removed assets too (deactivation door 8). */
  showInactive?: boolean;
};

/** The site page body: who and where, then the equipment grouped by type. */
export function SiteRegisterView({ site, initialQuery = "", role, newAgreement, showInactive = false }: SiteRegisterViewProps) {
  const words = useItemWords();
  const [query, setQuery] = useState(initialQuery);
  const searchRef = useRef<HTMLInputElement>(null);
  const listed = showInactive ? site.assets : site.assets.filter((asset) => asset.active);
  const groups = groupAssets(filterAssets(listed, query));
  const total = site.assets.filter((asset) => asset.active).length;
  const canWrite = role !== undefined && canWriteRecords(role);
  // An inactive site takes no new equipment and starts no agreement (deactivation AC 13).
  const canAdd = canWrite && site.active;
  const toggle = <ShowInactiveToggle href={`/sites/${site.id}`} showing={showInactive} />;
  const addAsset = canAdd && (
    <Link href={`/sites/${site.id}/assets/new`} className="btn dark sm">
      Add asset
    </Link>
  );

  function clearSearch() {
    setQuery("");
    searchRef.current?.focus();
  }

  const headerActions = canWrite ? (
    <>
      <Link href={`/sites/${site.id}/edit`} className="btn white sm">
        Edit
      </Link>
      {canAdd && (
        <Link href={`/sites/${site.id}/import`} className="btn white sm">
          {`Import ${words.singular} list`}
        </Link>
      )}
      {!site.liveAgreement && canAdd && newAgreement && <NewAgreementControl action={newAgreement} />}
      {addAsset}
    </>
  ) : undefined;
  const typeCount = new Set(site.assets.filter((asset) => asset.active).map((asset) => asset.typeCode)).size;
  const rows = groups.flatMap((group) => group.rows.map((asset) => ({ asset, type: group.heading.replace(/^[^-]*-\s*/, ""), heading: group.heading })));
  const columns: DataColumn<(typeof rows)[number]>[] = [
    {
      label: "Tag",
      cell: ({ asset, type }) => (
        <>
          <div className="t">
            {value(asset.unitNo)}
            {!asset.active && <span className="pill gray ml-2">{asset.replacedBy ? `Removed · replaced by ${asset.replacedBy}` : "Removed"}</span>}
          </div>
          <div className="s">{type}</div>
        </>
      ),
    },
    { label: "Model", hideSmall: true, cell: ({ asset }) => value(asset.typeModel) },
    { label: "Location", hideSmall: true, cell: ({ asset }) => <span className="s">{value(asset.location)}</span> },
    { label: "Source", num: true, cell: ({ asset }) => <span className={`pill ${asset.source === "import" ? "warn" : "gray"}`}>{asset.source === "import" ? "Imported" : "Manual"}</span> },
    ...(canWrite
      ? [
          {
            label: "Edit",
            num: true,
            cell: ({ asset, heading }: (typeof rows)[number]) => (
              <Link href={`/assets/${asset.id}/edit`} aria-label={`Edit ${asset.unitNo ?? heading}`} className="inline-flex min-h-11 min-w-11 items-center justify-end font-semibold lg:min-h-0">
                Edit
              </Link>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        crumbs={
          <>
            <Link href="/sites">Sites</Link>
            <span>/</span>
            <Link href={`/customers/${site.customerId}`}>{site.customerName}</Link>
            <span>/</span>
            <span>{site.name}</span>
          </>
        }
        title={site.name}
        badge={!site.active ? <span className="pill gray">Inactive</span> : undefined}
        subtitle={`${value(site.address)} · ${site.customerName}`}
        action={headerActions}
      />

      <div className="tiles">
        <StatCard label={words.Plural} value={String(total)} note={`${typeCount} ${typeCount === 1 ? "type" : "types"}`} />
        {site.liveAgreement ? (
          <Link href={`/agreements/${site.liveAgreement.id}`} className="tile">
            <small>Live agreement</small>
            <b>{site.liveAgreement.number}</b>
            <span className="d">{statusLabel(site.liveAgreement.status)}</span>
          </Link>
        ) : (
          <StatCard label="Live agreement" value="None" note="No agreement covers this site yet" />
        )}
        <StatCard label="Site contact" value={<span className="text-[22px]">{value(site.contactName)}</span>} note={`Approver: ${value(site.approverName ?? null)}`} />
      </div>

      {site.assets.length === 0 ? (
        <EmptyPanel title={`No ${words.plural} recorded yet`} text={`${words.Plural} ${itemVerb(words, "appears", "appear")} here once ${itemVerb(words, "it is", "they are")} added or imported.`}>
          {addAsset}
        </EmptyPanel>
      ) : (
        <SectionPanel
          id="site-register"
          title={words.Plural}
          note={`${total} ${total === 1 ? "asset" : "assets"}`}
          flush
          action={
            <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
              {listed.length > 0 && (
                <label className="block w-full md:w-56">
                  <span className="sr-only">{`Search ${words.plural}`}</span>
                  <input ref={searchRef} type="search" className="in" placeholder={`Search ${words.plural}`} value={query} onChange={(event) => setQuery(event.target.value)} />
                </label>
              )}
              {toggle}
            </div>
          }
        >
          {listed.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px]">
              <p className="m-0 font-semibold">No active assets.</p>
              {toggle}
            </div>
          ) : groups.length === 0 ? (
            <div className="in-box flex flex-wrap items-center gap-3 text-[14px]">
              <p className="m-0 font-semibold">{`No ${words.plural} ${itemVerb(words, "matches", "match")} "${query}"`}</p>
              <Button onClick={clearSearch}>Clear search</Button>
            </div>
          ) : (
            <DataTable label={words.Plural} columns={columns} rows={rows} rowKey={({ asset }) => asset.id} />
          )}
        </SectionPanel>
      )}
    </>
  );
}
