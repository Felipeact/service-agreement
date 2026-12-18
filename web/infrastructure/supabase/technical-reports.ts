import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { ConfirmOutcome, ConfirmView, ContractOption, ReportConfirmation, ReportFailure, TechnicalReportContracts, SendReportResult, TechnicalReportLifecycle, TechnicalReportReader, ReportRecord, ReportSummary, TechnicalReportWriter } from "@/application/ports";
import type { ChecklistResult, ContractPrefill, ReportKind, ReportStatus, SignoffRecord } from "@/domain/technical-reports";

// The generated types do not know these tables until database.types.ts is regenerated, so this adapter reads loosely
// and names its own row shapes. Everything it returns is typed by the ports.
type Client = SupabaseClient;

const LIST_CAP = 200;

type ReportRow = {
  id: string; number: number; version: number; status: ReportStatus; kind: ReportKind; work_date: string;
  client_name: string; site_address: string | null; client_email: string | null; summary: string; description: string;
  recommended_work: string[]; author_id: string; author_name: string; customer_id: string | null; site_id: string | null;
  agreement_id: string | null; signoff_mode: "on_site" | "link" | null; signoff_name: string | null; signoff_role: string | null;
  signoff_at: string | null; pdf_sha256: string | null; pdf_path: string | null;
  technical_report_units?: UnitRow[];
};
type UnitRow = {
  id: string; position: number; tag: string | null; type: string; model: string | null; serial: string | null; asset_id: string | null;
  technical_report_items?: { position: number; description: string; result: ChecklistResult | null; note: string | null }[];
};

function unexpected(error: Pick<PostgrestError, "code" | "message">): Error {
  return new Error(`Supabase error ${error.code}: ${error.message}`);
}

/** The refusals the report functions raise on purpose; the rest are logged and read as `unavailable`. */
export function reportFailure(error: Pick<PostgrestError, "code" | "message" | "hint">): ReportFailure {
  const hint = error.hint ?? "";
  if (error.code === "55000" && (hint === "report_locked" || hint === "use_send_report")) return "locked";
  if (error.code === "42501") return "forbidden";
  if (error.code === "P0002") return "not_found";
  if (error.code === "23514" || error.code === "22008" || error.code === "22023" || error.code === "55000") return "invalid";
  console.error(`A report write failed: ${error.code} ${error.message}`);
  return "unavailable";
}

function toRecord(row: ReportRow): ReportRecord {
  const signoff: SignoffRecord | null =
    row.signoff_name && row.signoff_at && row.signoff_mode ? { name: row.signoff_name, role: row.signoff_role, at: row.signoff_at, mode: row.signoff_mode } : null;
  const units = [...(row.technical_report_units ?? [])].sort((a, b) => a.position - b.position);
  return {
    id: row.id, authorId: row.author_id, customerId: row.customer_id, siteId: row.site_id, agreementId: row.agreement_id,
    number: row.number, version: row.version, status: row.status, kind: row.kind, workDate: row.work_date,
    clientName: row.client_name, siteAddress: row.site_address, clientEmail: row.client_email, summary: row.summary,
    description: row.description, recommendedWork: row.recommended_work, technicianName: row.author_name,
    agreementNumber: null, signoff, pdfSha256: row.pdf_sha256, pdfPath: row.pdf_path,
    units: units.map((unit) => ({
      id: unit.id, tag: unit.tag, type: unit.type, model: unit.model, serial: unit.serial, assetId: unit.asset_id, photoCaptions: [],
      items: [...(unit.technical_report_items ?? [])].sort((a, b) => a.position - b.position).map((item) => ({ description: item.description, result: item.result, note: item.note })),
    })),
  };
}

/** True when the archive table is not in the database yet (migration 20261217100000 not applied). */
export const isMissingTable = (error: Pick<PostgrestError, "code">): boolean => error.code === "42P01" || error.code === "PGRST205";

/**
 * The ids of the archived reports the caller can read (SP-19). Before the archive migration is applied, or if the read fails, nothing
 * is archived and the list still shows: archiving only hides reports, so failing open never exposes anything.
 */
export async function archivedIds(client: Client): Promise<Set<string>> {
  const { data, error } = await client.from("technical_report_archives").select("report_id").limit(5000);
  if (error) {
    if (!isMissingTable(error)) console.error(`Reading archived reports failed: ${error.code} ${error.message}`);
    return new Set();
  }
  return new Set(((data ?? []) as { report_id: string }[]).map((row) => row.report_id));
}

export function supabaseTechnicalReportReader(client: Client): TechnicalReportReader {
  return {
    async modules() {
      const { data, error } = await client.rpc("my_modules");
      if (error) throw unexpected(error);
      return (data ?? []) as string[];
    },

    async list() {
      const [reports, archived] = await Promise.all([
        client
          .from("technical_reports")
          .select("id, number, version, status, kind, client_name, site_address, work_date, author_name, technical_report_units(count)")
          .order("work_date", { ascending: false })
          .order("number", { ascending: false })
          .limit(LIST_CAP),
        archivedIds(client),
      ]);
      const { data, error } = reports;
      if (error) throw unexpected(error);
      return (data as unknown as (Omit<ReportRow, "technical_report_units"> & { technical_report_units: { count: number }[] })[]).map(
        (row): ReportSummary => ({
          id: row.id, number: row.number, version: row.version, status: row.status, kind: row.kind, clientName: row.client_name,
          siteAddress: row.site_address, workDate: row.work_date, authorName: row.author_name, unitCount: row.technical_report_units[0]?.count ?? 0,
          archived: archived.has(row.id),
        }),
      );
    },

    async get(id) {
      const { data, error } = await client
        .from("technical_reports")
        .select("*, technical_report_units(id, position, tag, type, model, serial, asset_id, technical_report_items(position, description, result, note))")
        .eq("id", id)
        .maybeSingle();
      if (error) throw unexpected(error);
      return data ? toRecord(data as unknown as ReportRow) : null;
    },
  };
}

export function supabaseTechnicalReportWriter(client: Client): TechnicalReportWriter {
  return {
    async save(id, draft) {
      const payload = {
        kind: draft.kind, workDate: draft.workDate, clientName: draft.clientName, siteAddress: draft.siteAddress,
        clientEmail: draft.clientEmail, summary: draft.summary, description: draft.description,
        recommendedWork: draft.recommendedWork, authorName: draft.authorName,
        customerId: draft.customerId ?? null, siteId: draft.siteId ?? null, agreementId: draft.agreementId ?? null,
        units: draft.units.map((unit) => ({
          id: unit.id ?? null, tag: unit.tag, type: unit.type, model: unit.model, serial: unit.serial, assetId: unit.assetId,
          items: unit.items.map((item) => ({ description: item.description, result: item.result ?? "", note: item.note })),
        })),
      };
      const { data, error } = await client.rpc("save_technical_report", { p_report: id, p_payload: payload });
      if (error) return { ok: false, reason: reportFailure(error) };
      return { ok: true, id: data as string };
    },
  };
}

const NOT_READY_HINTS = ["description_missing", "units_missing", "unanswered_items", "client_email_missing", "signoff_name_missing", "bad_mode"];

export function supabaseTechnicalReportLifecycle(client: Client): TechnicalReportLifecycle {
  return {
    async send(id, mode, signoffName, signoffRole): Promise<SendReportResult> {
      const { data, error } = await client.rpc("send_report", { p_report: id, p_mode: mode, p_signoff_name: signoffName, p_signoff_role: signoffRole });
      if (error) {
        const hint = error.hint ?? null;
        if (hint && NOT_READY_HINTS.includes(hint)) return { ok: false, reason: "not_ready", hint };
        return { ok: false, reason: reportFailure(error), hint };
      }
      return { ok: true, status: data as ReportStatus };
    },

    async createVersion(id, authorName) {
      const { data, error } = await client.rpc("create_report_version", { p_report: id, p_author_name: authorName });
      if (error) {
        if (error.hint === "already_draft" || error.hint === "not_latest") return { ok: false, reason: error.hint };
        return { ok: false, reason: reportFailure(error) };
      }
      return { ok: true, id: data as string };
    },

    async createLink(id, tokenHash) {
      const { data, error } = await client.rpc("create_report_link", { p_report: id, p_token_hash: tokenHash });
      if (error) {
        console.error(`A report link could not be made: ${error.code} ${error.message}`);
        return null;
      }
      return { expiresAt: new Date(data as string) };
    },

    async logExport(id) {
      const { error } = await client.rpc("log_report_export", { p_report: id });
      if (error) console.error(`An export could not be logged: ${error.code} ${error.message}`);
      return !error;
    },

    async logEmailed(id) {
      const { error } = await client.rpc("log_report_emailed", { p_report: id });
      if (error) console.error(`An emailed report could not be logged: ${error.code} ${error.message}`);
      return !error;
    },
  };
}

export function supabaseTechnicalReportContracts(client: Client): TechnicalReportContracts {
  return {
    async options(query) {
      const { data, error } = await client.rpc("technical_report_contract_options", { p_query: query.slice(0, 100) });
      if (error) throw unexpected(error);
      return (data as { agreement_id: string; number: string | null; customer_name: string; site_name: string | null; site_address: string | null }[]).map(
        (row): ContractOption => ({ agreementId: row.agreement_id, number: row.number, customerName: row.customer_name, siteName: row.site_name, siteAddress: row.site_address }),
      );
    },

    async prefill(agreementId) {
      const { data, error } = await client.rpc("technical_report_prefill", { p_agreement: agreementId });
      if (error) {
        if (error.code === "P0002" || error.code === "42501") return null;
        throw unexpected(error);
      }
      return data as ContractPrefill;
    },
  };
}

export function supabaseReportConfirmation(client: Client): ReportConfirmation {
  return {
    async view(tokenHash) {
      const { data, error } = await client.rpc("report_confirm_view", { p_token_hash: tokenHash });
      if (error) {
        console.error(`A confirmation page could not be read: ${error.code} ${error.message}`);
        return null;
      }
      return data as ConfirmView;
    },

    async confirm(tokenHash, name, role): Promise<ConfirmOutcome> {
      const { data, error } = await client.rpc("confirm_report", { p_token_hash: tokenHash, p_name: name, p_role: role });
      if (error) {
        if (error.hint === "name_missing") return "name_missing";
        console.error(`A confirmation failed: ${error.code} ${error.message}`);
        return "unavailable";
      }
      return data as ConfirmOutcome;
    },
  };
}
