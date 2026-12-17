import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Database } from "./database.types";
import { supabaseAuthGateway, supabaseMemberDirectory } from "./auth";

type AuthError = { status: number; code: string; message: string } | null;

function stubAuth(auth: Record<string, unknown>, rows: unknown[] = []) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    limit: vi.fn(async () => ({ data: rows, error: null })),
  };
  const rpc = vi.fn(async (): Promise<{ data: boolean | null; error: { code: string } | null }> => ({ data: false, error: null }));
  const client = { auth, from: vi.fn(() => query), rpc };
  return { client, query, rpc, typed: client as unknown as SupabaseClient<Database> };
}

const otpReply = (error: AuthError) => vi.fn(async () => ({ data: { user: null, session: null }, error }));
const claimsReply = (claims: Record<string, unknown> | null) =>
  vi.fn(async () =>
    claims ? { data: { claims, header: {}, signature: new Uint8Array() }, error: null } : { data: null, error: null },
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe("supabaseAuthGateway", () => {
  test("C1: asks Supabase for a link without creating a user", async () => {
    const signInWithOtp = otpReply(null);
    const { typed } = stubAuth({ signInWithOtp });

    expect(await supabaseAuthGateway(typed).requestMagicLink("owner@example.com")).toEqual({ ok: true });
    expect(signInWithOtp).toHaveBeenCalledTimes(1);
    expect(signInWithOtp).toHaveBeenCalledWith({ email: "owner@example.com", options: { shouldCreateUser: false } });
  });

  test("C3: an unknown email (422 otp_disabled) answers like a sent link", async () => {
    const { typed } = stubAuth({
      signInWithOtp: otpReply({ status: 422, code: "otp_disabled", message: "Signups not allowed for otp" }),
    });
    expect(await supabaseAuthGateway(typed).requestMagicLink("nobody@example.com")).toEqual({ ok: true });
  });

  test("C5: a 429 is rate_limited", async () => {
    const { typed } = stubAuth({
      signInWithOtp: otpReply({ status: 429, code: "over_email_send_rate_limit", message: "email rate limit exceeded" }),
    });
    expect(await supabaseAuthGateway(typed).requestMagicLink("owner@example.com")).toEqual({
      ok: false,
      code: "rate_limited",
    });
  });

  test("C6: any other error is unavailable and logs the code", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { typed } = stubAuth({ signInWithOtp: otpReply({ status: 500, code: "unexpected_failure", message: "boom" }) });

    expect(await supabaseAuthGateway(typed).requestMagicLink("owner@example.com")).toEqual({
      ok: false,
      code: "unavailable",
    });
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toContain("unexpected_failure");
  });

  test("C6: a failed request is unavailable and logs the cause", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const signInWithOtp = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const { typed } = stubAuth({ signInWithOtp });

    expect(await supabaseAuthGateway(typed).requestMagicLink("owner@example.com")).toEqual({
      ok: false,
      code: "unavailable",
    });
    expect(String(log.mock.calls[0][0])).toContain("fetch failed");
  });

  test("C8: verifies the token hash as an email link", async () => {
    const verifyOtp = otpReply(null);
    const { typed } = stubAuth({ verifyOtp });

    expect(await supabaseAuthGateway(typed).verifyEmailLink("abc")).toEqual({ ok: true });
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "abc", type: "email" });
  });

  test("C9: an expired or used link (403 otp_expired) is invalid_link", async () => {
    const { typed } = stubAuth({
      verifyOtp: otpReply({ status: 403, code: "otp_expired", message: "Email link is invalid or has expired" }),
    });
    expect(await supabaseAuthGateway(typed).verifyEmailLink("abc")).toEqual({ ok: false, code: "invalid_link" });
  });

  test("SP-9: a code from the email is checked for that address, as an email OTP", async () => {
    const verifyOtp = otpReply(null);
    const { typed } = stubAuth({ verifyOtp });

    expect(await supabaseAuthGateway(typed).verifyEmailCode("tech@example.com", "123456")).toEqual({ ok: true });
    expect(verifyOtp).toHaveBeenCalledWith({ email: "tech@example.com", token: "123456", type: "email" });
  });

  test("SP-9: a wrong, used or expired code (403 otp_expired) is invalid_code", async () => {
    const { typed } = stubAuth({ verifyOtp: otpReply({ status: 403, code: "otp_expired", message: "Token has expired or is invalid" }) });
    expect(await supabaseAuthGateway(typed).verifyEmailCode("tech@example.com", "123456")).toEqual({ ok: false, code: "invalid_code" });
  });

  test("SP-9: too many tries (429) is rate_limited", async () => {
    const { typed } = stubAuth({ verifyOtp: otpReply({ status: 429, code: "over_request_rate_limit", message: "slow down" }) });
    expect(await supabaseAuthGateway(typed).verifyEmailCode("tech@example.com", "123456")).toEqual({ ok: false, code: "rate_limited" });
  });

  test("SP-9: a server failure or a thrown error is unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = stubAuth({ verifyOtp: otpReply({ status: 500, code: "unexpected_failure", message: "boom" }) });
    expect(await supabaseAuthGateway(failed.typed).verifyEmailCode("tech@example.com", "123456")).toEqual({ ok: false, code: "unavailable" });
    const thrown = stubAuth({ verifyOtp: vi.fn(async () => { throw new Error("network"); }) });
    expect(await supabaseAuthGateway(thrown.typed).verifyEmailCode("tech@example.com", "123456")).toEqual({ ok: false, code: "unavailable" });
  });

  test("C21: signs out this browser only", async () => {
    const signOut = vi.fn(async () => ({ error: null }));
    const { typed } = stubAuth({ signOut });

    await supabaseAuthGateway(typed).signOut();
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});

describe("supabaseMemberDirectory", () => {
  const claims = { sub: "u1", email: "owner@example.com" };
  const whoamiRow = { org_id: "o1", org_name: "Service Pacts", role: "owner", frozen: false, plan: "team" };

  /** `whoami` answers `rows`; the older reads answer from the stub's defaults (rpc `my_org_frozen` false). */
  function stubWhoami(rows: unknown[] | null, error: { code: string } | null = null, membershipRows: unknown[] = []) {
    const stub = stubAuth({ getClaims: claimsReply(claims) }, membershipRows);
    stub.rpc.mockImplementation(async (...args: unknown[]) => (args[0] === "whoami" ? { data: rows, error } : { data: false, error: null }) as never);
    return stub;
  }

  test("C17: no claims is signed_out, without reading anything", async () => {
    const { typed, client, rpc } = stubAuth({ getClaims: claimsReply(null) });

    expect(await supabaseMemberDirectory(typed).currentMember()).toEqual({ status: "signed_out" });
    expect(client.from).toHaveBeenCalledTimes(0);
    expect(rpc).toHaveBeenCalledTimes(0);
  });

  test("C18: one whoami call becomes the member, with the plan, and no table is read", async () => {
    const { typed, client, rpc } = stubWhoami([whoamiRow]);

    expect(await supabaseMemberDirectory(typed).currentMember()).toEqual({
      status: "member",
      userId: "u1",
      email: "owner@example.com",
      orgId: "o1",
      orgName: "Service Pacts",
      role: "owner",
      billingRole: "owner",
      frozen: false,
      plan: "team",
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("whoami");
    expect(client.from).toHaveBeenCalledTimes(0);
  });

  test("a frozen workspace gives the member the viewer's read-only role and keeps the real one for billing", async () => {
    const { typed } = stubWhoami([{ ...whoamiRow, frozen: true }]);
    expect(await supabaseMemberDirectory(typed).currentMember()).toMatchObject({ status: "member", role: "viewer", billingRole: "owner", frozen: true });
  });

  test("a frozen workspace leaves a technician's role as it is", async () => {
    const { typed } = stubWhoami([{ ...whoamiRow, role: "technician", frozen: true }]);
    expect(await supabaseMemberDirectory(typed).currentMember()).toMatchObject({ role: "technician", frozen: true });
  });

  test("no billing row is a null plan", async () => {
    const { typed } = stubWhoami([{ ...whoamiRow, plan: null }]);
    expect(await supabaseMemberDirectory(typed).currentMember()).toMatchObject({ status: "member", plan: null });
  });

  test("C19: no whoami row is no_membership", async () => {
    const { typed } = stubWhoami([]);
    expect(await supabaseMemberDirectory(typed).currentMember()).toEqual({ status: "no_membership", email: "owner@example.com" });
  });

  describe("when whoami fails (its migration not applied yet), the older three reads answer", () => {
    test("the membership is looked up by the sub claim, earliest first, and the plan is left unread", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { typed, client, query, rpc } = stubWhoami(null, { code: "PGRST202" }, [{ org_id: "o1", role: "owner", orgs: { name: "Service Pacts" } }]);

      const member = await supabaseMemberDirectory(typed).currentMember();
      expect(member).toEqual({
        status: "member",
        userId: "u1",
        email: "owner@example.com",
        orgId: "o1",
        orgName: "Service Pacts",
        role: "owner",
        billingRole: "owner",
        frozen: false,
      });
      expect(client.from).toHaveBeenCalledWith("memberships");
      expect(query.eq).toHaveBeenCalledWith("user_id", "u1");
      expect(query.order).toHaveBeenCalledWith("created_at", { ascending: true });
      expect(query.limit).toHaveBeenCalledWith(1);
      expect(rpc).toHaveBeenCalledWith("my_org_frozen");
    });

    test("a frozen workspace still gives the viewer's role", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { typed, rpc } = stubAuth({ getClaims: claimsReply(claims) }, [{ org_id: "o1", role: "owner", orgs: { name: "Service Pacts" } }]);
      rpc.mockImplementation(async (...args: unknown[]) => (args[0] === "whoami" ? { data: null, error: { code: "PGRST202" } } : { data: true, error: null }) as never);
      expect(await supabaseMemberDirectory(typed).currentMember()).toMatchObject({ role: "viewer", billingRole: "owner", frozen: true });
    });

    test("a failed freeze read leaves the member's own role, so a database hiccup does not lock anyone out", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { typed, rpc } = stubAuth({ getClaims: claimsReply(claims) }, [{ org_id: "o1", role: "estimator", orgs: { name: "Service Pacts" } }]);
      rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });
      expect(await supabaseMemberDirectory(typed).currentMember()).toMatchObject({ role: "estimator", frozen: false });
    });

    test("C19: no membership row is no_membership", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { typed } = stubWhoami(null, { code: "PGRST202" }, []);
      expect(await supabaseMemberDirectory(typed).currentMember()).toEqual({ status: "no_membership", email: "owner@example.com" });
    });
  });
});
