import { describe, expect, test } from "vitest";
import { reportEmail } from "./report-email";

const input = {
  company: "Harbour Air", reportNumber: "TR-0007", clientName: "Tidewater <Hotel>", technician: "Marcus Lee", workDate: "2026-12-11",
  summary: "Quarterly PM done.", to: ["dana@tidewater.example", "ops@tidewater.example"], replyTo: "tech@harbour.example",
  pdf: { name: "TR-0007-v1.pdf", bytes: new Uint8Array([37, 80, 68, 70]) }, idempotencyKey: "k",
};

describe("reportEmail (SP-13)", () => {
  test("goes to every typed address with the PDF attached and no confirmation link", () => {
    const email = reportEmail(input);
    expect(email.to).toEqual(input.to);
    expect(email.subject).toBe("Harbour Air: job report TR-0007 (December 11, 2026)");
    expect(email.attachments).toEqual([{ filename: "TR-0007-v1.pdf", contentBase64: "JVBERg==" }]);
    expect(email.text).toContain("Quarterly PM done.");
    expect(email.text).not.toMatch(/confirm|http/i);
    expect(email.html).toContain("Tidewater &lt;Hotel&gt;");
  });
});
