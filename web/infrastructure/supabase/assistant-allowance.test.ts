import { describe, expect, test, vi } from "vitest";
import { supabaseAssistantAllowance } from "./assistant-allowance";

const client = (result: { data?: unknown; error?: { code: string; message: string } | null }) => {
  const rpc = vi.fn(async () => ({ data: result.data ?? null, error: result.error ?? null }));
  return { rpc, allowance: supabaseAssistantAllowance({ rpc } as never) };
};

describe("supabaseAssistantAllowance", () => {
  test("takes time and maps the three outcomes", async () => {
    const ok = client({ data: { allowed: true, granted: 600, remaining: 600 } });
    expect(await ok.allowance.take(1200, 600)).toEqual({ ok: true, granted: 600, remaining: 600 });
    expect(ok.rpc).toHaveBeenCalledWith("take_assistant_seconds", { p_limit: 1200, p_grant: 600 });
    expect(await client({ data: { allowed: false, granted: 0, remaining: 0 } }).allowance.take(1200, 600)).toEqual({ ok: false, reason: "exhausted" });
    expect(await client({ error: { code: "42501", message: "no" } }).allowance.take(1200, 600)).toEqual({ ok: false, reason: "forbidden" });
    expect(await client({ error: { code: "XX000", message: "boom" } }).allowance.take(1200, 600)).toEqual({ ok: false, reason: "unavailable" });
  });

  test("giving back never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = client({ error: { code: "XX000", message: "boom" } });
    await expect(failing.allowance.giveBack(300)).resolves.toBeUndefined();
    expect(failing.rpc).toHaveBeenCalledWith("give_back_assistant_seconds", { p_seconds: 300 });
  });
});
