import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { CodeFields } from "./code-fields";
import type { CodeState } from "./state";

const verifySignInCode = vi.fn();
const verifyEmailLink = vi.fn();
const acceptInvitations = vi.fn(async () => 1);
const redirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT ${path}`);
});
vi.mock("@/composition", () => ({ getContainer: vi.fn(async () => ({ verifySignInCode, verifyEmailLink, acceptInvitations, requestSignInLink })) }));
const rememberPendingEmail = vi.fn<(email: string) => Promise<void>>(async () => undefined);
const forgetPendingEmail = vi.fn(async () => undefined);
vi.mock("./pending-email", () => ({ rememberPendingEmail: (email: string) => rememberPendingEmail(email), forgetPendingEmail: () => forgetPendingEmail() }));
const requestSignInLink = vi.fn();
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const render = (state: CodeState, pending = false) => renderToStaticMarkup(createElement(CodeFields, { email: "tech@example.com", state, pending }));

function form(email: string, code: string) {
  const data = new FormData();
  data.set("email", email);
  data.set("code", code);
  return data;
}

afterEach(() => vi.clearAllMocks());

describe("sign-in code fields (SP-9)", () => {
  test("carries the address, asks for the code and says when to use it", () => {
    const html = render({ status: "idle" });
    expect(html).toMatch(/<input[^>]*type="hidden"[^>]*name="email"[^>]*value="tech@example.com"/);
    expect(html).toMatch(/<input[^>]*autoComplete="one-time-code"|<input[^>]*autocomplete="one-time-code"/i);
    expect(text(html)).toContain("Or type the code from the email");
    expect(text(html)).toContain("Use this if the link opens in another browser or app.");
    expect(html).not.toContain('role="alert"');
  });

  test("a wrong code says so and marks the field", () => {
    const html = render({ status: "invalid_code" });
    expect(text(html)).toContain("That code is wrong or has expired.");
    expect(html).toMatch(/<input[^>]*aria-invalid="true"/);
  });

  test("while checking, the button is disabled", () => {
    expect(render({ status: "idle" }, true)).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*Signing in\.\.\./);
  });
});

describe("verifySignInCodeAction", () => {
  test("a good code accepts invitations, then goes home in this browser", async () => {
    verifySignInCode.mockResolvedValue({ ok: true });
    const { verifySignInCodeAction } = await import("./actions");

    await expect(verifySignInCodeAction({ status: "idle" }, form("tech@example.com", "123456"))).rejects.toThrow("NEXT_REDIRECT /pipeline");
    expect(verifySignInCode).toHaveBeenCalledWith("tech@example.com", "123456");
    expect(acceptInvitations).toHaveBeenCalledTimes(1);
    expect(forgetPendingEmail).toHaveBeenCalledTimes(1);
  });

  test("a failed invitation acceptance does not undo the sign-in", async () => {
    verifySignInCode.mockResolvedValue({ ok: true });
    acceptInvitations.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { verifySignInCodeAction } = await import("./actions");

    await expect(verifySignInCodeAction({ status: "idle" }, form("tech@example.com", "123456"))).rejects.toThrow("NEXT_REDIRECT /pipeline");
  });

  test("a wrong code stays on the page with the reason, and nothing else happens", async () => {
    verifySignInCode.mockResolvedValue({ ok: false, code: "invalid_code" });
    const { verifySignInCodeAction } = await import("./actions");

    expect(await verifySignInCodeAction({ status: "idle" }, form("tech@example.com", "000000"))).toEqual({ status: "invalid_code" });
    expect(acceptInvitations).not.toHaveBeenCalled();
    expect(forgetPendingEmail).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("remembering the address the email went to (SP-9)", () => {
  const emailForm = (email: string) => {
    const data = new FormData();
    data.set("email", email);
    return data;
  };

  test("a sent email remembers the address, so a reload keeps the code box", async () => {
    requestSignInLink.mockResolvedValue({ ok: true, email: "tech@example.com" });
    const { requestSignInLinkAction } = await import("./actions");

    expect(await requestSignInLinkAction({ status: "idle" }, emailForm("Tech@Example.com"))).toEqual({ status: "sent", email: "tech@example.com" });
    expect(rememberPendingEmail).toHaveBeenCalledWith("tech@example.com");
  });

  test("an email that was not sent remembers nothing", async () => {
    requestSignInLink.mockResolvedValue({ ok: false, code: "rate_limited" });
    const { requestSignInLinkAction } = await import("./actions");

    expect(await requestSignInLinkAction({ status: "idle" }, emailForm("tech@example.com"))).toEqual({ status: "rate_limited", email: "tech@example.com" });
    expect(rememberPendingEmail).not.toHaveBeenCalled();
  });

  test("Use a different email forgets the address and shows the empty form", async () => {
    const { chooseAnotherEmailAction } = await import("./actions");

    await expect(chooseAnotherEmailAction()).rejects.toThrow("NEXT_REDIRECT /login");
    expect(forgetPendingEmail).toHaveBeenCalledTimes(1);
  });

  test("the code fields offer a different email only when they can", () => {
    const plain = renderToStaticMarkup(createElement(CodeFields, { email: "tech@example.com", state: { status: "idle" }, pending: false }));
    expect(plain).not.toContain("Use a different email");
    const offered = renderToStaticMarkup(createElement(CodeFields, { email: "tech@example.com", state: { status: "idle" }, pending: false, chooseAnotherEmail: async () => undefined }));
    expect(text(offered)).toContain("Not tech@example.com? Use a different email");
  });
});

describe("the email link's Sign in button (SP-43)", () => {
  const linkForm = (tokenHash: string, type = "email") => {
    const data = new FormData();
    data.set("token_hash", tokenHash);
    data.set("type", type);
    return data;
  };

  test("verifies the token, forgets the remembered address, accepts invitations and goes home, like the code", async () => {
    const { confirmSignInLinkAction } = await import("./actions");
    verifyEmailLink.mockResolvedValueOnce({ ok: true });
    await expect(confirmSignInLinkAction(linkForm("hash"))).rejects.toThrow("NEXT_REDIRECT /pipeline");
    expect(verifyEmailLink).toHaveBeenCalledWith("hash");
    expect(forgetPendingEmail).toHaveBeenCalled();
    expect(acceptInvitations).toHaveBeenCalled();
  });

  test("a refused token returns to sign in with the expired notice and keeps the remembered address", async () => {
    const { confirmSignInLinkAction } = await import("./actions");
    verifyEmailLink.mockResolvedValueOnce({ ok: false, code: "invalid_link" });
    await expect(confirmSignInLinkAction(linkForm("hash"))).rejects.toThrow("NEXT_REDIRECT /login?error=link_invalid");
    expect(forgetPendingEmail).not.toHaveBeenCalled();
  });

  test("a missing token or another type is refused without asking Supabase", async () => {
    const { confirmSignInLinkAction } = await import("./actions");
    await expect(confirmSignInLinkAction(linkForm(""))).rejects.toThrow("NEXT_REDIRECT /login?error=link_invalid");
    await expect(confirmSignInLinkAction(linkForm("hash", "signup"))).rejects.toThrow("NEXT_REDIRECT /login?error=link_invalid");
    expect(verifyEmailLink).not.toHaveBeenCalled();
  });
});
