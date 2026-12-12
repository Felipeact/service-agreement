import { describe, expect, test } from "vitest";
import { confirmLinkEmail } from "./confirm-email";

const base = { company: "Cool Air <Ltd>", reportNumber: "TR-0007", clientName: "Dana \"D\" Whitfield", technician: "Marcus & Co", to: "dana@example.test", url: "https://app.example.test/report-confirm/abc", expiresAt: new Date("2026-12-26T10:00:00Z"), idempotencyKey: "k1" };

describe("confirmLinkEmail", () => {
  test("names the report, the link and the expiry in both versions, and sends to the client only", () => {
    const mail = confirmLinkEmail(base);
    expect(mail.to).toEqual(["dana@example.test"]);
    expect(mail.subject).toContain("TR-0007");
    expect(mail.text).toContain(base.url);
    expect(mail.text).toContain("December 26, 2026");
    expect(mail.html).toContain(`href="${base.url}"`);
    expect(mail.attachments).toBeUndefined();
  });

  test("escapes every name in the HTML so a company or client name cannot inject markup", () => {
    const mail = confirmLinkEmail(base);
    expect(mail.html).not.toContain("<Ltd>");
    expect(mail.html).toContain("Cool Air &lt;Ltd&gt;");
    expect(mail.html).toContain("Marcus &amp; Co");
    expect(mail.html).toContain("Dana &quot;D&quot; Whitfield");
  });

  test("carries no price or money wording", () => {
    const mail = confirmLinkEmail(base);
    expect(`${mail.subject} ${mail.text}`).not.toMatch(/\$|price|invoice|fee/i);
  });
});
