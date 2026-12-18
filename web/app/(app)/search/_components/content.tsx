import Link from "next/link";
import type { ReactNode } from "react";
import type { SearchGroup, SearchResults } from "@/application/ports";
import { SEARCH_GROUP_LIMIT, SEARCH_MAX } from "@/domain/records";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { SectionPanel } from "@/components/ui/section-panel";
import { DEFAULT_ITEM_WORDS, itemText, type ItemWords } from "@/domain/org-settings";

/** A hit in the mockup's `.list-rows`: the name in bold, the detail muted under it. */
const ROW = "";
const TITLE = "block font-semibold break-words";
const DETAIL = "muted flex min-w-0 flex-wrap gap-x-2 break-words";

function Group<T extends { id: string }>({ title, group, row }: { title: string; group: SearchGroup<T>; row: (hit: T) => ReactNode }) {
  if (group.hits.length === 0) return null;
  const id = `search-${title.toLowerCase()}`;
  return (
    <SectionPanel id={id} title={title} flush action={<span className="pill gray">{group.hits.length}</span>}>
      <ul className="list-rows m-0 list-none p-0">
        {group.hits.map((hit) => (
          <li key={hit.id} className="contents">
            {row(hit)}
          </li>
        ))}
      </ul>
      {group.more && <p className="m-0 border-t border-[var(--line)] px-5 py-3 text-[13px] text-[var(--ink3)]">{`Showing the first ${SEARCH_GROUP_LIMIT}. Refine your search.`}</p>}
    </SectionPanel>
  );
}

/** The search page: its own field, then Customers, Sites and Equipment, or the prompt, or the no-match panel (global-search S1 to S3). */
export function SearchView({ query, results, words = DEFAULT_ITEM_WORDS }: { query: string; results: SearchResults | null; words?: ItemWords }) {
  const empty = results !== null && results.customers.hits.length + results.sites.hits.length + results.equipment.hits.length === 0;
  return (
    <>
      <PageHeader title="Search" subtitle={query && results !== null ? `Results for “${query}”.` : itemText("Customers, sites and equipment, in one box.", words)} />
      <form method="get" action="/search" role="search" className="flex max-w-[560px] flex-col gap-2 sm:flex-row sm:items-center">
        <label className="block flex-1">
          <span className="sr-only">Search</span>
          <input
            type="search"
            aria-label="Search"
            name="q"
            defaultValue={query}
            maxLength={SEARCH_MAX}
            placeholder="Name, address or unit number"
            className="in"
          />
        </label>
        <button type="submit" className="btn dark sm">
          Search
        </button>
      </form>

      {results === null ? (
        <EmptyPanel title="Start typing" text={itemText("Search customers, sites and equipment by name, address or unit number.", words)} />
      ) : empty ? (
        <EmptyPanel title={`${itemText("No customers, sites or equipment match “", words)}${query}”.`} text="Deactivated records are not searched." />
      ) : (
        <>
          <Group
            title="Customers"
            group={results.customers}
            row={(hit) => (
              <Link href={`/customers/${hit.id}`} className={ROW}>
                <span className={TITLE}>{hit.name}</span>
              </Link>
            )}
          />
          <Group
            title="Sites"
            group={results.sites}
            row={(hit) => (
              <Link href={`/sites/${hit.id}`} className={ROW}>
                <span className={TITLE}>{hit.name}</span>
                <span className={DETAIL}>
                  <span>{hit.customerName}</span>
                  {hit.address && <span>{hit.address}</span>}
                </span>
              </Link>
            )}
          />
          <Group
            title={words.Plural}
            group={results.equipment}
            row={(hit) => (
              <Link href={`/sites/${hit.siteId}`} className={ROW}>
                <span className={TITLE}>{hit.unitNo}</span>
                <span className={DETAIL}>
                  <span>{hit.typeName}</span>
                  <span>{hit.siteName}</span>
                  <span>{hit.customerName}</span>
                </span>
              </Link>
            )}
          />
        </>
      )}
    </>
  );
}
