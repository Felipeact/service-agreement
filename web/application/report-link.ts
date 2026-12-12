import { createHash, randomBytes } from "node:crypto";

/** A new confirmation token: 32 random bytes as 43 URL-safe characters. Only its hash is stored. */
export function issueReportToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashReportToken(token) };
}

/** The SHA-256 of a token as 64 hex characters, which is what the database keeps and compares. */
export function hashReportToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** A token the page will even look up: exactly the shape `issueReportToken` makes. Anything else is not sent to the database. */
export function isReportToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}
