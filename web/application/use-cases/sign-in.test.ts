import { describe, expect, test, vi } from "vitest";
import type { AuthGateway, MagicLinkResult } from "@/application/ports";
import { makeRequestSignInLink, makeVerifySignInCode } from "./sign-in";

function fakeGateway(result: MagicLinkResult = { ok: true }) {
  const gateway: AuthGateway = {
    requestMagicLink: vi.fn(async () => result),
    verifyEmailLink: vi.fn(async () => ({ ok: true as const })),
    verifyEmailCode: vi.fn(async () => ({ ok: true as const })),
    signOut: vi.fn(async () => {}),
  };
  return gateway;
}

describe("requestSignInLink", () => {
  test("C1: trims and lowercases the email before asking for a link", async () => {
    const gateway = fakeGateway();
    const result = await makeRequestSignInLink(gateway)("  Owner@Example.COM ");

    expect(result).toEqual({ ok: true, email: "owner@example.com" });
    expect(gateway.requestMagicLink).toHaveBeenCalledTimes(1);
    expect(gateway.requestMagicLink).toHaveBeenCalledWith("owner@example.com");
  });

  test.each([
    ["empty", ""],
    ["blank", "   "],
    ["no TLD", "owner@example"],
    ["no @", "owner.example.com"],
    ["a space", "own er@example.com"],
    ["255 characters", `${"a".repeat(243)}@example.com`],
  ])("C4: rejects %s without calling Supabase", async (_label, value) => {
    const gateway = fakeGateway();
    const result = await makeRequestSignInLink(gateway)(value);

    expect(result).toEqual({ ok: false, code: "invalid_email" });
    expect(gateway.requestMagicLink).toHaveBeenCalledTimes(0);
  });

  test("C4: accepts a 254-character address", async () => {
    const email = `${"a".repeat(242)}@example.com`;
    expect(email).toHaveLength(254);
    const gateway = fakeGateway();

    expect(await makeRequestSignInLink(gateway)(email)).toEqual({ ok: true, email });
  });
});

describe("verifySignInCode (SP-9: sign in where the email was asked for)", () => {
  test("normalizes the address and the code before asking Supabase", async () => {
    const gateway = fakeGateway();
    const result = await makeVerifySignInCode(gateway)("  Tech@Example.COM ", " 123 456 ");

    expect(result).toEqual({ ok: true });
    expect(gateway.verifyEmailCode).toHaveBeenCalledWith("tech@example.com", "123456");
  });

  test("accepts codes of 6 to 10 digits, with dashes", async () => {
    const gateway = fakeGateway();
    expect(await makeVerifySignInCode(gateway)("tech@example.com", "1234-5678")).toEqual({ ok: true });
    expect(gateway.verifyEmailCode).toHaveBeenCalledWith("tech@example.com", "12345678");
  });

  test.each([
    ["empty", "tech@example.com", ""],
    ["too short", "tech@example.com", "12345"],
    ["too long", "tech@example.com", "12345678901"],
    ["letters", "tech@example.com", "12a456"],
    ["a bad address", "tech@example", "123456"],
  ])("refuses %s without calling Supabase", async (_label, email, code) => {
    const gateway = fakeGateway();
    expect(await makeVerifySignInCode(gateway)(email, code)).toEqual({ ok: false, code: "invalid_code" });
    expect(gateway.verifyEmailCode).not.toHaveBeenCalled();
  });
});
