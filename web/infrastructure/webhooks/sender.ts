import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import type { WebhookSender } from "@/application/ports";
import { isPrivateAddress, validateWebhookUrl } from "@/domain/technical-reports/webhook";

const TIMEOUT_MS = 10_000;
const READ_LIMIT = 4096;

export type Resolve = (host: string) => Promise<string[]>;
export type SendOnce = (input: { address: string; family: 4 | 6; host: string; path: string; headers: Record<string, string>; body: string }) => Promise<number>;

const defaultResolve: Resolve = async (host) => (await lookup(host, { all: true })).map((entry) => entry.address);

/** One POST to a pinned address: the connection goes to the address we checked, while TLS and the Host header use the name. */
const defaultSend: SendOnce = ({ address, family, host, path, headers, body }) =>
  new Promise((resolve, reject) => {
    const req = httpsRequest(
      {
        host, path, method: "POST", servername: host, timeout: TIMEOUT_MS,
        headers: { ...headers, "Content-Length": Buffer.byteLength(body).toString() },
        // Whatever the name resolves to now, the socket opens to the address that passed the check.
        lookup: (_name, _options, callback) => (_options && (_options as { all?: boolean }).all ? (callback as unknown as (e: null, a: { address: string; family: number }[]) => void)(null, [{ address, family }]) : callback(null, address, family)),
      },
      (res) => {
        let read = 0;
        res.on("data", (chunk: Buffer) => {
          read += chunk.length;
          if (read > READ_LIMIT) res.destroy();
        });
        res.on("end", () => resolve(res.statusCode ?? 0));
        res.on("close", () => resolve(res.statusCode ?? 0));
        res.on("error", () => resolve(res.statusCode ?? 0));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timed out")));
    req.on("error", reject);
    req.end(body);
  });

/**
 * Sends a webhook message to a company's address. The address is checked again here (a saved address can be old), the name is
 * resolved and every answer must be a public address, and the connection is pinned to the checked address, so a name that
 * changes its answer between the check and the call cannot reach a private network. Redirects are never followed: a 3xx is
 * reported as the status it is, which the caller counts as not accepted.
 */
export function makeWebhookSender(deps: { resolve?: Resolve; send?: SendOnce } = {}): WebhookSender {
  const resolve = deps.resolve ?? defaultResolve;
  const send = deps.send ?? defaultSend;
  return {
    async post({ url, headers, body }) {
      const checked = validateWebhookUrl(url);
      if (!checked.ok) return { ok: false, status: null, error: "The address is not allowed." };
      const target = new URL(checked.url);
      let addresses: string[];
      try {
        addresses = await resolve(target.hostname);
      } catch {
        return { ok: false, status: null, error: "The address could not be found." };
      }
      if (addresses.length === 0) return { ok: false, status: null, error: "The address could not be found." };
      if (addresses.some(isPrivateAddress)) return { ok: false, status: null, error: "The address points to a private network." };
      const address = addresses[0] as string;
      try {
        const status = await send({ address, family: address.includes(":") ? 6 : 4, host: target.hostname, path: `${target.pathname}${target.search}`, headers, body });
        return { ok: true, status };
      } catch (err) {
        const message = err instanceof Error && err.message === "timed out" ? "The receiver took too long to answer." : "The receiver could not be reached.";
        return { ok: false, status: null, error: message };
      }
    },
  };
}
