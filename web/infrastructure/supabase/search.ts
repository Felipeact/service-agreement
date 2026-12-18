import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { AgreementSearch, CustomerSearch, Page, PageRequest, ReportSummary, TechnicalReportSearch } from "@/application/ports";
import type { AgreementStatus } from "@/domain/agreement";
import type { ContractStatus } from "@/domain/contract";
import { addDays, EXPIRING_WINDOW_DAYS, pipelineStage } from "@/domain/pipeline";
import { reportStage, type ReportKind, type ReportStatus } from "@/domain/technical-reports";
import { archivedIds } from "./technical-reports";
import type { Database } from "./database.types";

/**
 * The searches the tool layer runs (MCP, the public API and Ask AI), each one database call that filters, orders and pages in
 * SQL and returns only the columns a tool answers with (migration 20261215120000_search_in_database.sql). They run as the
 * member, so row-level security still decides what exists. Each asks for one row more than the page, to know if another follows.
 */

type Client = SupabaseClient<Database>;

function unexpected(error: Pick<PostgrestError, "code" | "message">): Error {
  return new Error(`Supabase error ${error.code}: ${error.message}`);
}

/** Cuts the extra row a read asked for and says whether it was there. */
function pageOf<T>(rows: T[], page: PageRequest): Page<T> {
  return { rows: rows.slice(0, page.limit), hasMore: rows.length > page.limit };
}

export function supabaseCustomerSearch(client: Client): CustomerSearch {
  return {
    async search(query, page) {
      const { data, error } = await client.rpc("search_customers", { p_query: query, p_limit: page.limit + 1, p_offset: page.offset });
      if (error) throw unexpected(error);
      return pageOf(
        (data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          primaryContact: row.primary_contact,
          primaryEmail: row.primary_email,
          primaryPhone: row.primary_phone,
          siteCount: row.site_count,
          agreementCount: row.agreement_count,
          annualCents: Number(row.annual_cents),
        })),
        page,
      );
    },

    async findActiveByName(name) {
      const { data, error } = await client.rpc("find_customer_by_name", { p_name: name });
      if (error) throw unexpected(error);
      const [row] = data ?? [];
      return row ? { id: row.id, name: row.name } : null;
    },
  };
}

export function supabaseAgreementSearch(client: Client): AgreementSearch {
  return {
    async search(filter, today, page) {
      const { data, error } = await client.rpc("search_agreements", {
        p_query: filter.query,
        p_status: filter.status ?? null,
        p_site_id: filter.siteId ?? null,
        p_expiring_from: filter.expiring ? today : null,
        p_expiring_to: filter.expiring ? addDays(today, EXPIRING_WINDOW_DAYS) : null,
        p_limit: page.limit + 1,
        p_offset: page.offset,
      });
      if (error) throw unexpected(error);
      return pageOf(
        (data ?? []).map((row) => {
          const status = row.status as AgreementStatus;
          return {
            id: row.id,
            number: row.number,
            status,
            stage: pipelineStage(status, row.contract_status as ContractStatus | null),
            site: row.site,
            customer: row.customer,
            versionNo: row.version_no,
            annualCents: row.annual_cents === null ? null : Number(row.annual_cents),
            updatedAt: row.updated_at,
            termEnd: row.term_end,
          };
        }),
        page,
      );
    },
  };
}

/** The database function returns at most this many rows per call (`least(100, p_limit)`). */
const REPORT_BATCH = 100;

/**
 * Field reports by the app's two states (SP-27). The database function still filters by one stored status, and archiving is a separate
 * table (SP-19), so no migration is needed: drafts (never archived) are filtered and paged in SQL; for finished reports, or to leave out
 * the archived ones, the adapter reads the function's ordered results in batches of 100 and filters and pages them here, so `hasMore`
 * stays exact. It reads at most offset + limit + 1 matching rows, which the tool layer caps at 10,025.
 */
export function supabaseTechnicalReportSearch(client: Client): TechnicalReportSearch {
  async function batch(query: string, status: ReportStatus | null, limit: number, offset: number): Promise<ReportSummary[]> {
    const { data, error } = await client.rpc("search_technical_reports", { p_query: query, p_status: status, p_limit: limit, p_offset: offset });
    if (error) throw unexpected(error);
    return (data ?? []).map((row) => ({
      id: row.id,
      number: row.number,
      version: row.version,
      status: row.status as ReportStatus,
      kind: row.kind as ReportKind,
      clientName: row.client_name,
      siteAddress: row.site_address,
      workDate: row.work_date,
      authorName: row.author_name,
      unitCount: row.unit_count,
    }));
  }

  return {
    async search(filter, page) {
      if (filter.status === "draft") {
        // Only a finished report can be archived, so a draft never is.
        const rows = await batch(filter.query, "draft", page.limit + 1, page.offset);
        return pageOf(rows.map((row) => ({ ...row, archived: false })), page);
      }
      const archived = await archivedIds(client);
      const mark = (row: ReportSummary): ReportSummary => ({ ...row, archived: archived.has(row.id) });
      if (filter.status === undefined && (filter.includeArchived || archived.size === 0)) {
        return pageOf((await batch(filter.query, null, page.limit + 1, page.offset)).map(mark), page);
      }
      const keep = (row: ReportSummary) => (filter.status !== "finished" || reportStage(row.status) === "finished") && (filter.includeArchived || row.archived !== true);
      const wanted = page.offset + page.limit + 1;
      const matched: ReportSummary[] = [];
      for (let from = 0; matched.length < wanted; from += REPORT_BATCH) {
        const rows = await batch(filter.query, null, REPORT_BATCH, from);
        for (const row of rows.map(mark)) if (keep(row)) matched.push(row);
        if (rows.length < REPORT_BATCH) break;
      }
      return pageOf(matched.slice(page.offset, wanted), page);
    },
  };
}
