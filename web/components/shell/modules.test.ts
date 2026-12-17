import { describe, expect, test } from "vitest";
import { FIELD_REPORTS, SERVICE_PACTS, activeModule, availableModules, fieldReportsAccess, fieldReportsNav } from "./modules";

const WITH = { enabled: true, technicianOnly: false };

describe("modules", () => {
  test("a company without Field Reports has Service Pacts alone, and a technician has Field Reports alone", () => {
    expect(availableModules()).toEqual([SERVICE_PACTS]);
    expect(availableModules(WITH)).toEqual([SERVICE_PACTS, FIELD_REPORTS]);
    expect(availableModules({ enabled: true, technicianOnly: true })).toEqual([FIELD_REPORTS]);
  });

  test("the page decides the module, for the report routes and nothing else", () => {
    const both = availableModules(WITH);
    for (const path of ["/technical-reports", "/technical-reports/new", "/technical-reports/webhook", "/technical-reports/abc?x=1"]) expect(activeModule(path, both)).toBe(FIELD_REPORTS);
    for (const path of ["/pipeline", "/agreements", "/technical-reportsX", "/reports", "/"]) expect(activeModule(path, both)).toBe(SERVICE_PACTS);
  });

  test("a route of a module the member does not have falls back to the module they do", () => {
    expect(activeModule("/technical-reports", availableModules())).toBe(SERVICE_PACTS);
    expect(activeModule("/pipeline", availableModules({ enabled: true, technicianOnly: true }))).toBe(FIELD_REPORTS);
  });

  test("owner and admin manage; a technician creates; everyone else does neither", () => {
    expect(fieldReportsAccess("owner")).toEqual({ canManage: true, canCreate: true });
    expect(fieldReportsAccess("admin")).toEqual({ canManage: true, canCreate: true });
    expect(fieldReportsAccess("technician")).toEqual({ canManage: false, canCreate: true });
    for (const role of ["estimator", "viewer", undefined]) expect(fieldReportsAccess(role)).toEqual({ canManage: false, canCreate: false });
  });

  test("the Field Reports menu follows the access, and All reports gives way to the pages that have their own item", () => {
    expect(fieldReportsNav({ canCreate: true, canManage: true }).map((item) => item.label)).toEqual(["All reports", "New report", "Webhook", "Data retention"]);
    expect(fieldReportsNav({ canCreate: true, canManage: false }).map((item) => item.label)).toEqual(["All reports", "New report"]);
    expect(fieldReportsNav({ canCreate: false, canManage: false }).map((item) => item.label)).toEqual(["All reports"]);
    expect(fieldReportsNav({ canCreate: true, canManage: true })[0]?.except).toEqual(["/technical-reports/new", "/technical-reports/assistant", "/technical-reports/webhook", "/technical-reports/retention", "/technical-reports/me"]);
  });
});
