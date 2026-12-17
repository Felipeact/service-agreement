import { describe, expect, test, vi } from "vitest";
import { deferredToolAudit } from "./tool-audit";

describe("deferredToolAudit", () => {
  test("record returns before the write runs, and the scheduled task writes the same entry", async () => {
    const tasks: Array<() => Promise<void>> = [];
    const inner = { record: vi.fn(async () => undefined) };
    const audit = deferredToolAudit(inner, (task) => tasks.push(task));

    await audit.record({ tool: "list_agreements", source: "api", ok: true });
    expect(inner.record).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(1);

    await tasks[0]();
    expect(inner.record).toHaveBeenCalledWith({ tool: "list_agreements", source: "api", ok: true });
  });

  test("a failed write is logged, never thrown", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const tasks: Array<() => Promise<void>> = [];
    const audit = deferredToolAudit({ record: async () => Promise.reject(new Error("Recording a tool call failed: 42501")) }, (task) => tasks.push(task));

    await audit.record({ tool: "x", source: "mcp", ok: false });
    await expect(tasks[0]()).resolves.toBeUndefined();
    expect(String(log.mock.calls[0][0])).toContain("42501");
    log.mockRestore();
  });
});
