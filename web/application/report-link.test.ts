import { describe, expect, test } from "vitest";
import { hashReportToken, isReportToken, issueReportToken } from "./report-link";

describe("report link tokens", () => {
  test("a token is 43 URL-safe characters, never repeats, and its hash is 64 hex characters", () => {
    const a = issueReportToken();
    const b = issueReportToken();
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.token).not.toBe(b.token);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashReportToken(a.token)).toBe(a.hash);
    expect(a.hash).not.toContain(a.token);
  });

  test("the hash matches the one the database recipe computes (sha256 of the text, hex)", () => {
    expect(hashReportToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  test("only the exact token shape is looked up", () => {
    expect(isReportToken(issueReportToken().token)).toBe(true);
    for (const bad of ["", "short", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}!`, `${"a".repeat(42)} `]) expect(isReportToken(bad)).toBe(false);
  });
});
