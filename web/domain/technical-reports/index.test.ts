import { describe, expect, test } from "vitest";
import {
  validatePhotoUpload, photoStorageKey, cleanPhotoCaption, validateRetentionYears,
  CHECKLIST_RESULTS,
  LIMITS,
  REPORT_STATUSES,
  buildReportExport,
  canReport,
  STATUS_LABELS,
  reportStage,
  canTransition,
  checklistFromScope,
  draftFromPrefill,
  numbersIn,
  tidyIsFaithful,
  checklistProgress,
  cleanText,
  csvCell,
  formatReportNumber,
  hasModule,
  isEditable,
  isLinkExpired,
  readyToSend,
  workNeededMissing,
  parseRecipients,
  reportCsv,
  statusAfterSend,
  validateReportDraft,
  type ReportDraft,
  type ReportRole,
  type StoredReport,
} from ".";

const unit = (over: Partial<ReportDraft["units"][number]> = {}): ReportDraft["units"][number] => ({
  tag: "RTU-3",
  type: "Rooftop unit",
  model: "Carrier 48TC-D14",
  serial: "3819K22841",
  assetId: null,
  items: [{ description: "Replace filters", result: "done", note: null }],
  photoCaptions: [],
  ...over,
});

const draft = (over: Partial<ReportDraft> = {}): ReportDraft => ({
  kind: "preventive_maintenance",
  workDate: "2026-12-11",
  clientName: "Tidewater Hotel",
  siteAddress: "1200 Harbour Rd, Vancouver",
  clientEmail: "dana@tidewater.example",
  summary: "Both units serviced.",
  description: "Replaced filters on both units.",
  recommendedWork: ["Replace supply fan belt, RTU-3"],
  units: [unit()],
  ...over,
});

const stored = (over: Partial<StoredReport> = {}): StoredReport => ({
  ...draft(),
  number: 142,
  version: 1,
  status: "signed_on_site",
  technicianName: "Marcus Lee",
  agreementNumber: "AG-1031",
  signoff: { name: "Dana Reyes", role: "Facility manager", at: "2026-12-11T11:42:00-08:00", mode: "on_site" },
  pdfSha256: null,
  ...over,
});

describe("module entitlement", () => {
  test("an org with the module has it; no list, an empty list or another module does not", () => {
    expect(hasModule(["technical_reports"], "technical_reports")).toBe(true);
    expect(hasModule([], "technical_reports")).toBe(false);
    expect(hasModule(null, "technical_reports")).toBe(false);
    expect(hasModule(undefined, "technical_reports")).toBe(false);
    expect(hasModule(["other"], "technical_reports")).toBe(false);
  });
});

describe("lifecycle", () => {
  test("only a draft is editable; every other status is a record", () => {
    expect(REPORT_STATUSES.filter(isEditable)).toEqual(["draft"]);
  });

  test("a draft is sent into one of three states, and each sign-off mode picks its own", () => {
    expect(statusAfterSend("on_site")).toBe("signed_on_site");
    expect(statusAfterSend("link")).toBe("awaiting_confirmation");
    expect(statusAfterSend("none")).toBe("sent");
    for (const mode of ["on_site", "link", "none"] as const) expect(canTransition("draft", statusAfterSend(mode))).toBe(true);
  });

  test("the only move after sending is a client confirming a link, and nothing returns to draft", () => {
    expect(canTransition("awaiting_confirmation", "confirmed")).toBe(true);
    for (const from of REPORT_STATUSES) expect(canTransition(from, "draft")).toBe(false);
    expect(canTransition("signed_on_site", "confirmed")).toBe(false);
    expect(canTransition("sent", "confirmed")).toBe(false);
    expect(canTransition("confirmed", "awaiting_confirmation")).toBe(false);
  });
});

describe("cleanText", () => {
  test("removes control and bidi override characters, normalises line breaks, trims and caps", () => {
    expect(cleanText("  a\u0000b‮c\r\nd  ", 50)).toBe("abc\nd");
    expect(cleanText("x\n\n\n\n\ny", 50)).toBe("x\n\ny");
    expect(cleanText("abcdef", 3)).toBe("abc");
    expect(cleanText(null, 5)).toBe("");
  });

  test("keeps ordinary accented and non-latin text", () => {
    expect(cleanText("Réparation à São Paulo", 50)).toBe("Réparation à São Paulo");
  });
});

describe("validateReportDraft", () => {
  test("accepts a complete draft and returns it cleaned", () => {
    const result = validateReportDraft({ ...draft(), clientName: "  Tidewater Hotel " });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.clientName).toBe("Tidewater Hotel");
  });

  test("an unfinished draft with no units still saves", () => {
    expect(validateReportDraft(draft({ units: [], description: "" })).ok).toBe(true);
  });

  test("refuses an unknown kind, a real-looking but impossible date, and a missing client", () => {
    const result = validateReportDraft({ ...draft(), kind: "other_thing" as never, workDate: "2026-02-30", clientName: " " });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["clientName", "kind", "workDate"]);
  });

  test("February 29 is real only in a leap year", () => {
    expect(validateReportDraft(draft({ workDate: "2028-02-29" })).ok).toBe(true);
    expect(validateReportDraft(draft({ workDate: "2027-02-29" })).ok).toBe(false);
  });

  test("an email that is not an email is refused; an empty one is allowed", () => {
    expect(validateReportDraft(draft({ clientEmail: "not-an-email" })).ok).toBe(false);
    expect(validateReportDraft(draft({ clientEmail: null })).ok).toBe(true);
  });

  test("a result outside the four allowed is refused, and too many units are refused", () => {
    const bad = unit({ items: [{ description: "x", result: "maybe" as never, note: null }] });
    expect(validateReportDraft(draft({ units: [bad] })).ok).toBe(false);
    expect(validateReportDraft(draft({ units: Array.from({ length: LIMITS.units + 1 }, () => unit()) })).ok).toBe(false);
  });

  test("text in the description is capped at the limit", () => {
    const result = validateReportDraft(draft({ description: "a".repeat(LIMITS.description + 500) }));
    expect(result.ok && result.value.description.length).toBe(LIMITS.description);
  });
});

describe("checklist from the sold scope", () => {
  const tasks = [
    { description: "Replace filters", visitMonths: null },
    { description: "Inspect heat exchanger", visitMonths: [10] },
    { description: "Clean condenser coil", visitMonths: [4, 10] },
  ];

  test("an every-visit task always appears; a seasonal one only in its months", () => {
    expect(checklistFromScope(tasks, 12).map((item) => item.description)).toEqual(["Replace filters"]);
    expect(checklistFromScope(tasks, 10).map((item) => item.description)).toEqual(["Replace filters", "Inspect heat exchanger", "Clean condenser coil"]);
    expect(checklistFromScope(tasks, 4).map((item) => item.description)).toEqual(["Replace filters", "Clean condenser coil"]);
  });

  test("every item starts unanswered, so nothing is ticked for the technician", () => {
    for (const item of checklistFromScope(tasks, 10)) expect(item).toMatchObject({ result: null, note: null });
  });

  test("progress counts answered items, N/A included", () => {
    expect(checklistProgress([{ description: "a", result: "na", note: null }, { description: "b", result: null, note: null }])).toEqual({ answered: 1, total: 2 });
    expect(CHECKLIST_RESULTS).toContain("na");
  });
});

describe("readyToSend", () => {
  test("a complete preventive maintenance report can be sent on site", () => {
    expect(readyToSend(draft(), "on_site")).toEqual({ ok: true });
  });

  test("an unanswered checklist item blocks a preventive maintenance report and names the unit", () => {
    const check = readyToSend(draft({ units: [unit({ items: [{ description: "Replace filters", result: null, note: null }] })] }), "on_site");
    expect(check).toEqual({ ok: false, reasons: ["RTU-3: 1 checklist item still unanswered."] });
  });

  test("a diagnostic report needs a description and no checklist", () => {
    expect(readyToSend(draft({ kind: "diagnostic", units: [] }), "none")).toEqual({ ok: true });
    expect(readyToSend(draft({ kind: "diagnostic", units: [], description: "" }), "none")).toMatchObject({ ok: false });
  });

  test("a preventive maintenance report with no unit is refused", () => {
    expect(readyToSend(draft({ units: [] }), "none")).toMatchObject({ ok: false });
  });

  test("a check marked Needs work must say what work is needed, on any type of report", () => {
    const vague = unit({ items: [{ description: "Belt", result: "needs_work", note: null }, { description: "Filters", result: "needs_work", note: "  " }] });
    expect(readyToSend(draft({ units: [vague] }), "none")).toEqual({ ok: false, reasons: ['RTU-3: say what work is needed for "Belt", "Filters".'] });
    expect(readyToSend(draft({ kind: "diagnostic", units: [vague] }), "none")).toMatchObject({ ok: false });
    const explained = unit({ items: [{ description: "Belt", result: "needs_work", note: "Replace the cracked supply fan belt" }] });
    expect(readyToSend(draft({ units: [explained] }), "none")).toEqual({ ok: true });
  });

  test("workNeededMissing lists only needs-work checks with no note", () => {
    const items = [
      { description: "A", result: "needs_work" as const, note: null },
      { description: "B", result: "needs_work" as const, note: "Replace" },
      { description: "C", result: "done" as const, note: null },
    ];
    expect(workNeededMissing(items).map((item) => item.description)).toEqual(["A"]);
  });

  test("a link sign-off needs the client's email; the other modes do not", () => {
    const noEmail = draft({ clientEmail: null });
    expect(readyToSend(noEmail, "link")).toMatchObject({ ok: false });
    expect(readyToSend(noEmail, "on_site")).toEqual({ ok: true });
    expect(readyToSend(noEmail, "none")).toEqual({ ok: true });
  });
});

describe("who may do what", () => {
  const roles: ReportRole[] = ["owner", "admin", "estimator", "viewer", "technician"];

  test("owner and admin may do everything on any report", () => {
    for (const role of ["owner", "admin"] as const) for (const author of [true, false]) expect(canReport(role, "export", author)).toBe(true);
  });

  test("a technician acts only on their own reports, and cannot export or manage integrations", () => {
    expect(canReport("technician", "create", false)).toBe(true);
    for (const action of ["view", "edit_draft", "delete_draft", "archive", "send", "create_version"] as const) {
      expect(canReport("technician", action, true)).toBe(true);
      expect(canReport("technician", action, false)).toBe(false);
    }
    expect(canReport("technician", "export", true)).toBe(false);
    expect(canReport("technician", "manage_integrations", true)).toBe(false);
  });

  test("only the office emails a report to the client, never a technician (SP-16)", () => {
    expect(canReport("technician", "email_client", true)).toBe(false);
    expect(canReport("owner", "email_client", false)).toBe(true);
    expect(canReport("admin", "email_client", false)).toBe(true);
  });

  test("reportStage names the app's two states: a draft, or finished for every other status (SP-27)", () => {
    expect(reportStage("draft")).toBe("draft");
    for (const status of ["sent", "awaiting_confirmation", "signed_on_site", "confirmed"] as const) expect(reportStage(status)).toBe("finished");
  });

  test("reports are not signed: every older status reads as Finished (SP-20)", () => {
    for (const status of ["sent", "awaiting_confirmation", "signed_on_site", "confirmed"] as const) expect(STATUS_LABELS[status]).toBe("Finished");
    expect(STATUS_LABELS.draft).toBe("Draft");
  });

  test("estimators and viewers have no access at all", () => {
    for (const role of roles.filter((r) => r === "estimator" || r === "viewer")) {
      for (const action of ["create", "view", "export"] as const) expect(canReport(role, action, true)).toBe(false);
    }
  });
});

describe("numbers and links", () => {
  test("a report number is TR- and at least four digits", () => {
    expect(formatReportNumber(7)).toBe("TR-0007");
    expect(formatReportNumber(142)).toBe("TR-0142");
    expect(formatReportNumber(12345)).toBe("TR-12345");
  });

  test("a link is expired at its expiry instant and after, not before", () => {
    expect(isLinkExpired("2026-12-25T00:00:00Z", "2026-12-24T23:59:59Z")).toBe(false);
    expect(isLinkExpired("2026-12-25T00:00:00Z", "2026-12-25T00:00:00Z")).toBe(true);
    expect(isLinkExpired("2026-12-25T00:00:00Z", "2027-01-01T00:00:00Z")).toBe(true);
  });
});

describe("export, schema 1", () => {
  test("the JSON keeps the contract's field names, and links are optional", () => {
    const json = buildReportExport(stored());
    expect(json).toMatchObject({ schema: 1, report: "TR-0142", version: 1, status: "signed_on_site", work_date: "2026-12-11", type: "preventive_maintenance" });
    expect(json.client).toEqual({ name: "Tidewater Hotel", site: "1200 Harbour Rd, Vancouver" });
    expect(json.links).toEqual({ agreement: "AG-1031" });
    expect(json.equipment[0]).toMatchObject({ tag: "RTU-3", serial: "3819K22841" });
    expect(json.signoff).toMatchObject({ name: "Dana Reyes", mode: "on_site" });
    expect(buildReportExport(stored({ agreementNumber: null })).links).toEqual({ agreement: null });
  });

  test("an unsigned report exports a null sign-off and carries no price or internal id", () => {
    const json = buildReportExport(stored({ signoff: null, status: "sent" }));
    expect(json.signoff).toBeNull();
    expect(JSON.stringify(json)).not.toMatch(/assetId|org_id|price|cents/i);
  });
});

describe("csv", () => {
  test("a cell with a comma, quote or line break is quoted, and quotes are doubled", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(3)).toBe("3");
  });

  test("a cell that would run as a spreadsheet formula is defused", () => {
    for (const text of ["=SUM(A1)", "+1", "-2+3", "@cmd", "\tx"]) expect(csvCell(text).startsWith("'") || csvCell(text).startsWith('"\'')).toBe(true);
  });

  test("one row per checklist item under a header, and a unit with no items still gets a row", () => {
    const csv = reportCsv(stored({ units: [unit({ items: [{ description: "Replace filters", result: "done", note: "ok" }, { description: "Inspect belt", result: "needs_work", note: null }] }), unit({ tag: "AHU-1", items: [] })] }));
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatch(/^report,version,status,/);
    expect(lines[1]).toContain("TR-0142,1,signed_on_site,2026-12-11");
    expect(lines[3]).toContain("AHU-1");
  });
});

describe("draftFromPrefill", () => {
  const prefill = {
    agreementId: "a1", agreementNumber: "SA-1", customerId: "c1", customerName: "Tidewater Hotel", siteId: "s1", siteName: "Main building",
    siteAddress: "1200 Harbour Rd", clientEmail: " dana@tidewater.example ",
    units: [{ assetId: "x1", tag: "RTU-3", type: "Rooftop unit", model: null, tasks: [{ description: "Replace filters", visitMonths: null }, { description: "Clean condenser coil", visitMonths: [4, 10] }] }],
  };

  test("fills client, site and links, and starts every checklist item unanswered", () => {
    const draft = draftFromPrefill(prefill, 10);
    expect(draft).toMatchObject({ customerId: "c1", siteId: "s1", agreementId: "a1", clientName: "Tidewater Hotel", siteAddress: "1200 Harbour Rd", clientEmail: "dana@tidewater.example" });
    expect(draft.units[0]).toMatchObject({ assetId: "x1", tag: "RTU-3", type: "Rooftop unit", id: null, serial: null });
    expect(draft.units[0].items.map((item) => [item.description, item.result])).toEqual([["Replace filters", null], ["Clean condenser coil", null]]);
  });

  test("a seasonal task is left out of the other months, and a site with no address falls back to its name", () => {
    const draft = draftFromPrefill({ ...prefill, siteAddress: null }, 1);
    expect(draft.units[0].items.map((item) => item.description)).toEqual(["Replace filters"]);
    expect(draft.siteAddress).toBe("Main building");
  });

  test("holds a unit count within the report limit", () => {
    const many = Array.from({ length: LIMITS.units + 5 }, (_, index) => ({ assetId: `x${index}`, tag: null, type: "Unit", model: null, tasks: [] }));
    expect(draftFromPrefill({ ...prefill, units: many }, 6).units).toHaveLength(LIMITS.units);
  });
});

describe("tidyIsFaithful", () => {
  test("rewording that keeps every number is faithful, in any order", () => {
    expect(numbersIn("Changed filters on 3 and 4, belt at 1,200 rpm, 2.5 amps")).toEqual(["3", "4", "1,200", "2.5"]);
    expect(tidyIsFaithful("changed filters on 3 and 4. belt 1,200 rpm", "The filters on units 4 and 3 were replaced. The belt ran at 1,200 rpm.")).toBe(true);
    expect(tidyIsFaithful("no numbers here", "Nothing was measured.")).toBe(true);
  });

  test("an invented, dropped or changed number is not faithful", () => {
    expect(tidyIsFaithful("filters on 3", "Filters on 3 and 4 were replaced.")).toBe(false);
    expect(tidyIsFaithful("filters on 3 and 4", "Filters on 3 were replaced.")).toBe(false);
    expect(tidyIsFaithful("pressure 40 psi", "Pressure was 45 psi.")).toBe(false);
    expect(tidyIsFaithful("two filters", "Filters were replaced on 2 units.")).toBe(false);
  });
});

describe("report photos", () => {
  const org = "11111111-1111-4111-8111-111111111111";
  const report = "22222222-2222-4222-8222-222222222222";
  const photo = "33333333-3333-4333-8333-333333333333";

  test("accepts a JPEG, PNG or WebP of a sensible size and refuses the rest", () => {
    expect(validatePhotoUpload({ contentType: "image/jpeg", bytes: 1000 })).toEqual({ ok: true, contentType: "image/jpeg" });
    expect(validatePhotoUpload({ contentType: "image/webp", bytes: 10 * 1024 * 1024 }).ok).toBe(true);
    expect(validatePhotoUpload({ contentType: "image/heic", bytes: 1000 }).ok).toBe(false);
    expect(validatePhotoUpload({ contentType: "text/html", bytes: 1000 }).ok).toBe(false);
    expect(validatePhotoUpload({ contentType: "image/jpeg", bytes: 0 }).ok).toBe(false);
    expect(validatePhotoUpload({ contentType: "image/jpeg", bytes: 10 * 1024 * 1024 + 1 }).ok).toBe(false);
  });

  test("builds the key the bucket policy expects", () => {
    expect(photoStorageKey(org, report, photo, "image/jpeg")).toBe(`${org}/${report}/${photo}.jpg`);
    expect(photoStorageKey(org, report, photo, "image/png")).toMatch(/\.png$/);
  });

  test("tidies a caption to one short line", () => {
    expect(cleanPhotoCaption("  Cracked \n  belt  ")).toBe("Cracked belt");
    expect(cleanPhotoCaption("a".repeat(500)).length).toBe(200);
  });
});

describe("retention years", () => {
  test("accepts whole years from 1 to 15, as a number or as typed text", () => {
    expect(validateRetentionYears(7)).toEqual({ ok: true, years: 7 });
    expect(validateRetentionYears("10")).toEqual({ ok: true, years: 10 });
    expect(validateRetentionYears(1).ok).toBe(true);
    expect(validateRetentionYears(15).ok).toBe(true);
  });

  test("refuses zero, sixteen, fractions, empty and non-numbers", () => {
    for (const bad of [0, 16, 7.5, "", "abc", null, undefined, -3]) expect(validateRetentionYears(bad).ok).toBe(false);
  });
});

describe("tidy allowance", () => {
  test("is 30 a day, and the message names it and says the member's own words still save", async () => {
    const { TIDY_DAILY_LIMIT, TIDY_EXHAUSTED_MESSAGE } = await import("./index");
    expect(TIDY_DAILY_LIMIT).toBe(30);
    expect(TIDY_EXHAUSTED_MESSAGE).toContain("30");
    expect(TIDY_EXHAUSTED_MESSAGE).toContain("Your own words still save fine");
  });
});

describe("parseRecipients (SP-13)", () => {
  test("takes one or more typed addresses, any separator, repeats dropped", () => {
    expect(parseRecipients(" dana@tidewater.example ")).toEqual({ ok: true, emails: ["dana@tidewater.example"] });
    expect(parseRecipients("a@x.example, b@x.example;A@x.example\nc@x.example")).toEqual({ ok: true, emails: ["a@x.example", "b@x.example", "c@x.example"] });
  });

  test("refuses nothing typed, a non-address and more than five", () => {
    expect(parseRecipients("  ")).toMatchObject({ ok: false });
    expect(parseRecipients("a@x.example, dana")).toEqual({ ok: false, reason: '"dana" is not an email address.' });
    expect(parseRecipients(["a", "b", "c", "d", "e", "f"].map((name) => `${name}@x.example`).join(","))).toMatchObject({ ok: false });
  });
});
