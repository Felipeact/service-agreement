import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { AgreementSearch, CustomerSearch, Page, PageRequest, TechnicalReportSearch } from "@/application/ports";
import type { AgreementStatus } from "@/domain/agreement";
import type { ContractStatus } from "@/domain/contract";
import { addDays, EXPIRING_WINDOW_DAYS, pipelineStage } from "@/domain/pipeline";
import type { ReportKind, ReportStatus } from "@/domain/technical-reports";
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

export function supabaseTechnicalReportSearch(client: Client): TechnicalReportSearch {
  return {
    async search(filter, page) {
      const { data, error } = await client.rpc("search_technical_reports", { p_query: filter.query, p_status: filter.status ?? null, p_limit: page.limit + 1, p_offset: page.offset });
      if (error) throw unexpected(error);
      return pageOf(
        (data ?? []).map((row) => ({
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
        })),
        page,
      );
    },
  };
}
