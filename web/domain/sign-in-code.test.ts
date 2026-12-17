import { describe, expect, test } from "vitest";
import { isSignInCode, normalizeSignInCode } from "./sign-in-code";

describe("sign-in code", () => {
  test("drops spaces and dashes", () => {
    expect(normalizeSignInCode(" 123 456 ")).toBe("123456");
    expect(normalizeSignInCode("1234-5678")).toBe("12345678");
  });

  test.each([["123456", true], ["1234567890", true], ["12345", false], ["12345678901", false], ["12a456", false], ["", false]])("%s is a code: %s", (input, expected) => {
    expect(isSignInCode(input)).toBe(expected);
  });
});
