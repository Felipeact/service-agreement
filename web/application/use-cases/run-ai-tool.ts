import type { TechnicalReportReader, TechnicalReportLifecycle, TechnicalReportSearch } from "@/application/ports";
import { TECHNICAL_REPORTS_MODULE, buildReportExport, canReport, formatReportNumber, hasModule, reportStage, type ReportRole } from "@/domain/technical-reports";
import type { AgreementReader, AgreementSearch, AgreementStore, AssetStore, ContactStore, CustomerDirectory, CustomerSearch, CustomerStore, RecordSearch, ReportReader, SiteRegister, SiteStore, ToolAudit } from "@/application/ports";
import { normalized } from "@/domain/imports";
import { validateAsset, validateContact, validateCustomer, validateSite } from "@/domain/records";
import type { ResolveEquipmentTypes } from "./resolve-equipment-types";
import { planAccessMessage, planAllows } from "@/domain/billing/plan-access";
import { AI_TOOLS, mayRunTool, parseToolCall, toolByName, type ToolCall, type ToolDefinition } from "@/domain/ai-tools";
import type { ReportRange } from "@/domain/reports";
import type { GenerateServiceLinesResult } from "./generate-service-lines";

/** Who is calling. Always built from the verified session, never from anything the model sent. */
export type ToolCaller = { userId: string; orgId: string; email: string; orgName: string; role: string; canWrite: boolean; plan: string | null };

export type ToolResult = { ok: true; data: unknown } | { ok: false; error: string };

type Deps = {
  /** The searches run in the database: filtered, ordered and paged there, never by loading every row (search_* tools). */
  agreements: AgreementSearch;
  customerSearch: CustomerSearch;
  technicalReportSearch: TechnicalReportSearch;
  agreementReader: AgreementReader;
  agreementStore: AgreementStore;
  /** The writers the customer, site and equipment tools use: the same stores the forms use, so the same rules and RLS apply. */
  customerStore: CustomerStore;
  contactStore: ContactStore;
  siteStore: SiteStore;
  assetStore: AssetStore;
  sites: SiteRegister;
  /** Gives each equipment wording a type of the org's, making a new type when none fits. */
  resolveTypes: ResolveEquipmentTypes;
  customers: CustomerDirectory;
  records: RecordSearch;
  reports: ReportReader;
  /** The technical-reports reads, behind the module switch and the report access rules the pages use. */
  technicalReports: TechnicalReportReader & Pick<TechnicalReportLifecycle, "logExport">;
  generateServiceLines: (agreementId: string) => Promise<GenerateServiceLinesResult>;
  audit: ToolAudit;
  /** The business day, `YYYY-MM-DD`. */
  today: () => string;
  /** Switch for the write tools (`MCP_WRITE_TOOLS=off` turns them off). */
  writesEnabled: boolean;
  /** Which door the call came through, written to the audit row. The in-app door (`app`) is every plan's: only MCP and the API are gated by plan. */
  source: "mcp" | "api" | "app";
};

const dollars = (cents: number | null | undefined): number | null => (typeof cents === "number" ? Math.round(cents) / 100 : null);
/** The paging part of a search answer: whether more follows, and the offset that reads it. */
const paging = (offset: number, shown: number, hasMore: boolean) => ({ hasMore, nextOffset: hasMore ? offset + shown : null });
const UNAVAILABLE = { ok: false, error: "That could not be read right now. Try again in a moment." } as const;

/**
 * The shared tool dispatcher (assistant tool layer). One sequence for every call, whatever AI client sent it: the tool must exist,
 * the arguments must pass the catalogue's strict check, the caller's role must allow it (reads for anyone, the two draft writes for
 * owners, admins and estimators), and only then does it run, through the same member-scoped readers and stores the pages use, so the
 * database's row-level security still decides what exists. Each call is audited, and what comes back is the minimum the model needs.
 */
export function makeRunAiTool(deps: Deps) {
  const { agreements, agreementReader, agreementStore, customers, records, reports, audit } = deps;

  /** Whether the caller's plan lets this door run a tool of this kind: always, for the app's own assistant. */
  const planOpen = (caller: ToolCaller, access: "read" | "write") => deps.source === "app" || planAllows(caller.plan, deps.source, access);

  /** The tools this caller may see: every read, and the writes only when their role and the switch allow. */
  function toolsFor(caller: ToolCaller): ToolDefinition[] {
    return AI_TOOLS.filter((tool) => mayRunTool(tool.access, caller.canWrite, deps.writesEnabled) && planOpen(caller, tool.access));
  }

  /** The refusal for a company without the module or a role that may not read reports; null when the caller may go on. */
  async function technicalReportsGate(caller: ToolCaller): Promise<ToolResult | null> {
    const modules = await deps.technicalReports.modules().catch(() => []);
    if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { ok: false, error: "Field Reports is not switched on for this company." };
    if (!canReport(caller.role as ReportRole, "view", true)) return { ok: false, error: "Your role may not read field reports." };
    return null;
  }

  async function execute(call: ToolCall, caller: ToolCaller): Promise<ToolResult> {
    const day = deps.today();
    switch (call.tool) {
      case "who_am_i":
        return { ok: true, data: { email: caller.email, company: caller.orgName, role: caller.role, canCreateDrafts: caller.canWrite && deps.writesEnabled && planOpen(caller, "write") } };
      case "search_customers": {
        const { rows: found, hasMore } = await deps.customerSearch.search(call.query, { limit: call.limit, offset: call.offset });
        return { ok: true, data: { count: found.length, ...paging(call.offset, found.length, hasMore), customers: found.map((row) => ({ id: row.id, name: row.name, primaryContact: row.primaryContact, email: row.primaryEmail, phone: row.primaryPhone, sites: row.siteCount, agreements: row.agreementCount, yearlyValueCad: dollars(row.annualCents) })) } };
      }
      case "get_customer": {
        const detail = await customers.detail(call.customerId);
        if (!detail) return { ok: false, error: "No customer with that id." };
        return {
          ok: true,
          data: {
            id: detail.id,
            name: detail.name,
            active: detail.active,
            contacts: detail.contacts.map((contact) => ({ id: contact.id, name: contact.name, email: contact.email, phone: contact.phone })),
            sites: detail.sites.map((site) => ({ id: site.id, name: site.name, address: site.address, equipmentUnits: site.assetCount, active: site.active })),
            agreements: detail.agreements.map((agreement) => ({ id: agreement.id, number: agreement.number, site: agreement.siteName, stage: agreement.stage, version: agreement.versionNo, yearlyValueCad: dollars(agreement.annualCents) })),
          },
        };
      }
      case "search_sites_and_equipment": {
        const found = await records.search(call.query);
        return {
          ok: true,
          data: {
            customers: found.customers.hits,
            sites: found.sites.hits.map((site) => ({ id: site.id, name: site.name, customer: site.customerName, address: site.address })),
            equipment: found.equipment.hits.map((unit) => ({ id: unit.id, unitNo: unit.unitNo, type: unit.typeName, siteId: unit.siteId, site: unit.siteName, customer: unit.customerName })),
            more: found.customers.more || found.sites.more || found.equipment.more,
          },
        };
      }
      case "search_agreements": {
        const { rows: found, hasMore } = await agreements.search({ status: call.status, siteId: call.siteId, expiring: call.expiringSoon || undefined, query: call.query }, day, { limit: call.limit, offset: call.offset });
        return { ok: true, data: { count: found.length, ...paging(call.offset, found.length, hasMore), agreements: found.map((row) => ({ id: row.id, number: row.number, status: row.status, stage: row.stage, customer: row.customer, site: row.site, version: row.versionNo, yearlyValueCad: dollars(row.annualCents), termEnd: row.termEnd, updatedAt: row.updatedAt })) } };
      }
      case "get_agreement": {
        const detail = await agreementReader.get(call.agreementId);
        if (!detail) return { ok: false, error: "No agreement with that id." };
        return {
          ok: true,
          data: {
            id: detail.id,
            number: detail.number,
            status: detail.status,
            stage: detail.stage,
            customer: detail.customer,
            site: detail.site,
            editable: detail.editable,
            shownVersion: detail.shown.versionNo,
            yearlyValueCad: dollars(detail.shown.annualCents),
            lines: detail.shown.lines.map((line) => ({ description: line.description, visitsPerYear: line.visitsPerYear, costPerVisitCad: dollars(line.costPerVisitCents), yearlyCad: dollars(line.annualCents), covers: line.equipment.map((type) => type.name) })),
            history: (detail.timeline ?? []).slice(0, 15).map((entry) => ({ label: entry.label, at: entry.at.toISOString(), version: entry.versionNo, by: entry.by })),
          },
        };
      }
      case "get_expiring_agreements": {
        const result = await reports.renewals();
        if (!result.ok) return { ok: false, error: result.code === "forbidden" ? "Your role may not read this report." : UNAVAILABLE.error };
        const rows = result.value.filter((row) => row.daysLeft <= call.withinDays);
        return { ok: true, data: { withinDays: call.withinDays, count: rows.length, agreements: rows.map((row) => ({ id: row.agreementId, number: row.number, customer: row.customer, site: row.site, termEnd: row.termEnd, daysLeft: row.daysLeft, renewal: row.kind, yearlyValueCad: dollars(row.valueCents) })) } };
      }
      case "get_revenue_summary": {
        const range = rangeOf(call, day);
        const [headline, byCustomer] = await Promise.all([reports.headline(range), reports.revenueByCustomer()]);
        if (!headline.ok) return { ok: false, error: headline.code === "forbidden" ? "Your role may not read this report." : UNAVAILABLE.error };
        const top = byCustomer.ok ? byCustomer.value.slice(0, 5).map((row) => ({ customer: row.customer, agreements: row.agreements, yearlyValueCad: dollars(row.valueCents) })) : [];
        const value = headline.value;
        return { ok: true, data: { range, recurringYearlyCad: dollars(value.recurringCents), pipelineCad: dollars(value.pipelineCents), signed: value.signed, accepted: value.accepted, refused: value.refused, expired: value.expired, averageDaysToSign: value.avgDaysToSign, topCustomers: top } };
      }
      case "search_technical_reports": {
        const gate = await technicalReportsGate(caller);
        if (gate) return gate;
        const { rows, hasMore } = await deps.technicalReportSearch.search({ query: call.query, status: call.status, includeArchived: call.includeArchived }, { limit: call.limit, offset: call.offset });
        // The app's two states (SP-27): the older signing statuses never leave the database.
        return { ok: true, data: { count: rows.length, ...paging(call.offset, rows.length, hasMore), reports: rows.map((row) => ({ id: row.id, number: formatReportNumber(row.number), version: row.version, status: reportStage(row.status), archived: row.archived === true, type: row.kind, client: row.clientName, site: row.siteAddress, workDate: row.workDate, technician: row.authorName, units: row.unitCount })) } };
      }
      case "get_technical_report": {
        const gate = await technicalReportsGate(caller);
        if (gate) return gate;
        const report = await deps.technicalReports.get(call.reportId);
        if (!report || !canReport(caller.role as ReportRole, "view", report.authorId === caller.userId)) return { ok: false, error: "No report with that id." };
        if (report.status === "draft") return { ok: false, error: "That report is still a draft; only a finished report can be read." };
        if (!(await deps.technicalReports.logExport(report.id))) return UNAVAILABLE;
        return { ok: true, data: buildReportExport(report) };
      }
      case "create_customer": {
        const checked = validateCustomer({ name: call.name });
        if (!checked.ok) return { ok: false, error: checked.errors.name ?? "The customer could not be created." };
        // One indexed lookup over every active customer, not a scan of the first rows of the list.
        const same = await deps.customerSearch.findActiveByName(checked.value.name);
        if (same) return { ok: true, data: { customerId: same.id, name: same.name, created: false, note: "A customer with this name already exists, so it was used. Do not create it again." } };
        const made = await deps.customerStore.create(caller.orgId, checked.value);
        if (!made.ok) return { ok: false, error: made.code === "forbidden" ? "Your role may not add customers." : UNAVAILABLE.error };
        let contact: { added: boolean; note?: string } = { added: false };
        if (call.contactName) {
          const contactChecked = validateContact({ name: call.contactName, email: call.contactEmail ?? "", phone: call.contactPhone ?? "" });
          const stored = contactChecked.ok ? await deps.contactStore.create(caller.orgId, made.id, contactChecked.value) : null;
          contact = stored?.ok ? { added: true } : { added: false, note: "The customer was created, but the contact could not be added; add it from the customer's page." };
        } else if (call.contactEmail || call.contactPhone) contact = { added: false, note: "A contact needs a name; ask the user for it if they want one added." };
        return { ok: true, data: { customerId: made.id, name: checked.value.name, created: true, contact, next: "Ask the user for the site's name and address, then call create_site." } };
      }
      case "create_site": {
        const detail = await customers.detail(call.customerId);
        if (!detail) return { ok: false, error: "No customer with that id." };
        if (!detail.active) return { ok: false, error: "That customer is inactive, so a site cannot be added to it." };
        const same = detail.sites.find((site) => site.active && site.name.trim().toLowerCase() === call.name.toLowerCase());
        if (same) return { ok: true, data: { siteId: same.id, name: same.name, address: same.address, created: false, note: "This customer already has a site of that name, so it was used." } };
        const checked = validateSite({ name: call.name, address: call.address ?? "", siteContactId: "" }, []);
        if (!checked.ok) return { ok: false, error: checked.errors.name ?? checked.errors.address ?? "The site could not be created." };
        const made = await deps.siteStore.create(caller.orgId, call.customerId, checked.value);
        if (!made.ok) return { ok: false, error: made.code === "forbidden" ? "Your role may not add sites." : made.code === "not_found" ? "No active customer with that id." : UNAVAILABLE.error };
        return { ok: true, data: { siteId: made.id, name: checked.value.name, address: checked.value.address, created: true, next: "Call add_equipment with the equipment list, then create_agreement_draft and generate_service_lines." } };
      }
      case "add_equipment": {
        const site = await deps.sites.get(call.siteId);
        if (!site) return { ok: false, error: "No site with that id." };
        if (!site.active || !site.customerActive) return { ok: false, error: "That site is inactive, so equipment cannot be added to it." };
        const resolved = await deps.resolveTypes(caller.orgId, call.units.map((unit) => unit.type));
        const already = new Set(site.assets.filter((asset) => asset.active && normalized(asset.unitNo ?? "") !== "").map((asset) => `${asset.typeCode}|${normalized(asset.unitNo ?? "")}`));
        const counts = new Map<string, number>();
        const newTypes = new Set<string>();
        const unresolved: string[] = [];
        let added = 0;
        let skipped = 0;
        for (const unit of call.units) {
          const type = resolved.byKey.get(normalized(unit.type));
          if (!type) {
            unresolved.push(unit.type);
            continue;
          }
          const unitKey = normalized(unit.unitNo ?? "");
          const key = `${type.code}|${unitKey}`;
          if (unitKey !== "" && already.has(key)) {
            skipped += 1;
            continue;
          }
          const checked = validateAsset({ assetTypeId: type.typeId, unitNo: unit.unitNo ?? "", typeModel: unit.typeModel ?? "", location: unit.location ?? "" }, [type.typeId]);
          if (!checked.ok) {
            unresolved.push(unit.type);
            continue;
          }
          const made = await deps.assetStore.create(caller.orgId, call.siteId, checked.value);
          if (!made.ok) {
            if (made.code === "forbidden") return { ok: false, error: "Your role may not add equipment." };
            unresolved.push(unit.type);
            continue;
          }
          if (unitKey !== "") already.add(key);
          added += 1;
          counts.set(type.name, (counts.get(type.name) ?? 0) + 1);
          if (type.created) newTypes.add(type.name);
        }
        if (added === 0 && skipped === 0) return { ok: false, error: "No equipment could be added right now. Try again in a moment." };
        return {
          ok: true,
          data: {
            siteId: call.siteId,
            added,
            skippedAlreadyOnSite: skipped,
            notAdded: unresolved,
            byType: [...counts].map(([type, units]) => ({ type, units })),
            newEquipmentTypesCreated: [...newTypes],
            next: "Call create_agreement_draft for this site, then generate_service_lines.",
          },
        };
      }
      case "create_agreement_draft": {
        const created = await agreementStore.create(call.siteId);
        if (created.ok) return { ok: true, data: { agreementId: created.id, status: "draft", openAt: `/agreements/${created.id}`, note: "A draft only; nothing was sent to the customer." } };
        if (created.code === "open_exists") return { ok: false, error: `That site already has a live agreement (${created.number}); open it instead.` };
        if (created.code === "plan_limit") return { ok: false, error: `The ${created.plan} plan's limit of ${created.limit} live agreements is reached.` };
        return { ok: false, error: created.code === "forbidden" ? "Your role may not create agreements." : "No active site with that id, or it could not be created." };
      }
      case "generate_service_lines": {
        const result = await deps.generateServiceLines(call.agreementId);
        if (result.ok) return { ok: true, data: { added: result.added, openAt: `/agreements/${call.agreementId}` } };
        return { ok: false, error: result.code === "locked" ? "That agreement is already sent, so its lines are locked." : result.code === "not_found" ? "No agreement with that id." : "The service lines could not be built." };
      }
    }
  }

  /** Runs one tool call for a verified caller. Never throws: a failure is a short message, and nothing from another org can be named. */
  async function runTool(name: string, args: unknown, caller: ToolCaller): Promise<ToolResult> {
    const definition = toolByName(name);
    const parsed = parseToolCall(name, args);
    const outcome = await (async (): Promise<ToolResult> => {
      if (!definition || !parsed.ok) return { ok: false, error: parsed.ok ? "Unknown tool." : parsed.error };
      if (!mayRunTool(definition.access, caller.canWrite, deps.writesEnabled)) return { ok: false, error: "Your role, or this server, does not allow that tool." };
      if (!planOpen(caller, definition.access)) return { ok: false, error: planAccessMessage(deps.source === "app" ? "api" : deps.source, definition.access, caller.plan) };
      try {
        return await execute(parsed.call, caller);
      } catch (cause) {
        console.error(`AI tool ${definition.name} failed: ${cause instanceof Error ? cause.name : "error"}`);
        return UNAVAILABLE;
      }
    })();
    // The audit row names the tool and the outcome, never the arguments or the answer.
    await audit.record({ tool: definition?.name ?? "unknown", source: deps.source, ok: outcome.ok }).catch(() => undefined);
    return outcome;
  }

  return { runTool, toolsFor };
}

function rangeOf(call: Extract<ToolCall, { tool: "get_revenue_summary" }>, today: string): ReportRange {
  const to = call.to ?? today;
  if (call.from) return { from: call.from, to };
  const [year, month, day] = to.split("-").map(Number);
  const from = new Date(Date.UTC(year - 1, month - 1, day + 1));
  return { from: from.toISOString().slice(0, 10), to };
}
