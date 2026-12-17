import { describe, expect, test, vi } from "vitest";
import type { ReportRecord } from "@/application/ports";
import { makeReportPdf, makeReportPreview } from "./report-pdf";

const report = { id: "r1", number: 7, version: 2, status: "confirmed" } as unknown as ReportRecord;
const tenant = { name: "Harbour", address: null, phone: null, accent: "#000000" };
const BYTES = new Uint8Array([1, 2, 3]);

function build(over: { report?: ReportRecord | null; read?: unknown[]; store?: unknown } = {}) {
  const read = vi.fn();
  for (const result of over.read ?? [{ ok: false, reason: "none" }]) read.mockResolvedValueOnce(result);
  const store = vi.fn(async () => over.store ?? { ok: true });
  const render = vi.fn(async () => BYTES);
  const load = vi.fn(async () => []);
  const run = makeReportPdf({
    getReport: async () => (over.report === undefined ? report : over.report),
    photos: { load }, store: { read, store } as never, renderer: { render }, tenant: async () => tenant, sha256: () => "f".repeat(64), nameOf: (r) => `TR-000${r.number}`,
  });
  return { run, read, store, render };
}

describe("makeReportPdf", () => {
  test("draws, stores with its fingerprint and returns the file the first time", async () => {
    const { run, render, store } = build();
    expect(await run("r1")).toEqual({ ok: true, bytes: BYTES, name: "TR-0007-v2.pdf" });
    expect(render).toHaveBeenCalledOnce();
    expect(store).toHaveBeenCalledWith("r1", BYTES, "f".repeat(64));
  });

  test("returns the stored file without drawing again", async () => {
    const { run, render } = build({ read: [{ ok: true, bytes: BYTES }] });
    expect((await run("r1")).ok).toBe(true);
    expect(render).not.toHaveBeenCalled();
  });

  test("refuses a stored file whose fingerprint no longer matches, and does not replace it", async () => {
    const { run, render, store } = build({ read: [{ ok: false, reason: "mismatch" }] });
    expect(await run("r1")).toEqual({ ok: false, reason: "mismatch" });
    expect(render).not.toHaveBeenCalled();
    expect(store).not.toHaveBeenCalled();
  });

  test("a draft or a missing report has no PDF", async () => {
    expect(await build({ report: { ...report, status: "draft" } as ReportRecord }).run("r1")).toEqual({ ok: false, reason: "not_found" });
    expect(await build({ report: null }).run("r1")).toEqual({ ok: false, reason: "not_found" });
  });

  test("when someone stored it first, returns theirs; when storing fails, still hands over what was drawn", async () => {
    const raced = build({ read: [{ ok: false, reason: "none" }, { ok: true, bytes: new Uint8Array([9]) }], store: { ok: false, reason: "exists" } });
    expect(await raced.run("r1")).toMatchObject({ ok: true, bytes: new Uint8Array([9]) });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await build({ store: { ok: false, reason: "unavailable" } }).run("r1")).toMatchObject({ ok: true, bytes: BYTES });
  });

  test("a drawing failure reads as unavailable and never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const run = makeReportPdf({ getReport: async () => report, photos: { load: async () => [] }, store: { read: async () => ({ ok: false, reason: "none" }), store: async () => ({ ok: true }) } as never,
      renderer: { render: async () => { throw new Error("boom"); } }, tenant: async () => tenant, sha256: () => "", nameOf: () => "TR" });
    expect(await run("r1")).toEqual({ ok: false, reason: "unavailable" });
  });
});

describe("makeReportPreview (SP-12)", () => {
  const deps = (current: ReportRecord | null) => {
    const render = vi.fn(async () => BYTES);
    const reportPdf = vi.fn(async () => ({ ok: true as const, bytes: BYTES, name: "TR-0007-v2.pdf" }));
    const run = makeReportPreview({ getReport: async () => current, photos: { load: async () => [] }, renderer: { render }, tenant: async () => tenant, nameOf: (r) => `TR-000${r.number}`, reportPdf });
    return { run, render, reportPdf };
  };

  test("draws a draft on the fly and stores nothing", async () => {
    const { run, render, reportPdf } = deps({ ...report, status: "draft" } as ReportRecord);
    expect(await run("r1")).toEqual({ ok: true, bytes: BYTES, name: "TR-0007-draft.pdf", isDraft: true });
    expect(render).toHaveBeenCalledOnce();
    expect(reportPdf).not.toHaveBeenCalled();
  });

  test("a sent report is its stored record, and an unknown report is not found", async () => {
    const sent = deps(report);
    expect(await sent.run("r1")).toEqual({ ok: true, bytes: BYTES, name: "TR-0007-v2.pdf" });
    expect(sent.render).not.toHaveBeenCalled();
    expect(await deps(null).run("r1")).toEqual({ ok: false, reason: "not_found" });
  });
});
