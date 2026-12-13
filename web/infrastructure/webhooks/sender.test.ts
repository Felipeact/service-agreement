import { describe, expect, test, vi } from "vitest";
import { makeWebhookSender } from "./sender";

const input = { url: "https://hooks.example.com/in?x=1", headers: { A: "b" }, body: "{}" };

describe("makeWebhookSender", () => {
  test("sends to the checked address with the name kept for TLS and the host", async () => {
    const send = vi.fn(async () => 204);
    const result = await makeWebhookSender({ resolve: async () => ["93.184.216.34"], send }).post(input);
    expect(result).toEqual({ ok: true, status: 204 });
    expect(send).toHaveBeenCalledWith({ address: "93.184.216.34", family: 4, host: "hooks.example.com", path: "/in?x=1", headers: { A: "b" }, body: "{}" });
  });

  test("a name that resolves to a private address is never called, even when only one answer is private", async () => {
    for (const answers of [["127.0.0.1"], ["169.254.169.254"], ["10.0.0.7"], ["93.184.216.34", "192.168.1.5"], ["::1"], ["::ffff:10.0.0.1"]]) {
      const send = vi.fn(async () => 200);
      const result = await makeWebhookSender({ resolve: async () => answers, send }).post(input);
      expect(result).toEqual({ ok: false, status: null, error: "The address points to a private network." });
      expect(send).not.toHaveBeenCalled();
    }
  });

  test("an address that is not allowed is refused before any lookup", async () => {
    const resolve = vi.fn(async () => ["93.184.216.34"]);
    for (const url of ["http://hooks.example.com/in", "https://localhost/in", "https://10.0.0.1/in", "https://user:pw@hooks.example.com/in"]) {
      expect((await makeWebhookSender({ resolve, send: vi.fn() }).post({ ...input, url })).ok).toBe(false);
    }
    expect(resolve).not.toHaveBeenCalled();
  });

  test("a name that cannot be found, or an empty answer, is reported plainly", async () => {
    const missing = await makeWebhookSender({ resolve: async () => { throw new Error("ENOTFOUND"); }, send: vi.fn() }).post(input);
    expect(missing).toEqual({ ok: false, status: null, error: "The address could not be found." });
    expect((await makeWebhookSender({ resolve: async () => [], send: vi.fn() }).post(input)).ok).toBe(false);
  });

  test("a timeout and a refused connection are different messages, and a 3xx is just a status", async () => {
    const resolve = async () => ["93.184.216.34"];
    expect(await makeWebhookSender({ resolve, send: async () => { throw new Error("timed out"); } }).post(input)).toEqual({ ok: false, status: null, error: "The receiver took too long to answer." });
    expect(await makeWebhookSender({ resolve, send: async () => { throw new Error("ECONNREFUSED"); } }).post(input)).toEqual({ ok: false, status: null, error: "The receiver could not be reached." });
    expect(await makeWebhookSender({ resolve, send: async () => 302 }).post(input)).toEqual({ ok: true, status: 302 });
  });

  test("an IPv6 answer is sent with family 6", async () => {
    const send = vi.fn(async () => 200);
    await makeWebhookSender({ resolve: async () => ["2606:4700:4700::1111"], send }).post(input);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ family: 6 }));
  });
});
