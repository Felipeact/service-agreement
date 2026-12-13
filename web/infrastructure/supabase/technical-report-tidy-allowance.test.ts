import { describe, expect, test, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseTidyAllowance } from "./technical-report-tidy-allowance";

const client = (reply: { data?: unknown; error?: { code: string; message: string } | null }) => {
  const rpc = vi.fn(async () => ({ data: reply.data ?? null, error: reply.error ?? null }));
  return { rpc, allowance: supabaseTidyAllowance({ rpc } as unknown as SupabaseClient) };
};

describe("supabaseTidyAllowance", () => {
  test("takes a use with the limit and returns the count", async () => {
    const { rpc, allowance } = client({ data: { allowed: true, used: 4, limit: 30 } });
    expect(await allowance.take(30)).toEqual({ ok: true, used: 4, limit: 30 });
    expect(rpc).toHaveBeenCalledWith("take_report_tidy_use", { p_limit: 30 });
  });

  test("reports an allowance that is used up", async () => {
    const { allowance } = client({ data: { allowed: false, used: 30, limit: 30 } });
    expect(await allowance.take(30)).toEqual({ ok: false, reason: "exhausted" });
  });

  test("tells a refusal from a failure, and never allows on an empty answer", async () => {
    expect(await client({ error: { code: "42501", message: "x" } }).allowance.take(30)).toEqual({ ok: false, reason: "forbidden" });
    expect(await client({ error: { code: "XX000", message: "x" } }).allowance.take(30)).toEqual({ ok: false, reason: "unavailable" });
    expect(await client({}).allowance.take(30)).toEqual({ ok: false, reason: "unavailable" });
  });

  test("a failed give-back does not throw", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { rpc, allowance } = client({ error: { code: "XX000", message: "x" } });
    await expect(allowance.giveBack()).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("give_back_report_tidy_use");
    log.mockRestore();
  });
});
