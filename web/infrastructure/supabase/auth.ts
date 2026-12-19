import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthGateway, CurrentMember, MemberDirectory, MemberRole } from "@/application/ports";
import type { Database } from "./database.types";

type Client = SupabaseClient<Database>;

/** What Supabase answers when `shouldCreateUser: false` meets an unknown email (422). */
const UNKNOWN_EMAIL = "otp_disabled";

function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export function supabaseAuthGateway(client: Client): AuthGateway {
  return {
    async requestMagicLink(email) {
      try {
        const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        if (!error || error.code === UNKNOWN_EMAIL) return { ok: true };
        if (error.status === 429) return { ok: false, code: "rate_limited" };
        console.error(`Sign-in link failed: ${error.code ?? error.status} ${error.message}`);
      } catch (cause) {
        console.error(`Sign-in link failed: ${describeCause(cause)}`);
      }
      return { ok: false, code: "unavailable" };
    },

    async verifyEmailLink(tokenHash) {
      try {
        const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
        if (!error) return { ok: true };
        // Logged, so a link that keeps failing shows why in the server log (SP-43). Never the token.
        console.error(`Sign-in link refused: ${error.code ?? error.status} ${error.message}`);
        return { ok: false, code: "invalid_link" };
      } catch (cause) {
        console.error(`Sign-in link verification failed: ${describeCause(cause)}`);
        return { ok: false, code: "invalid_link" };
      }
    },

    async verifyEmailCode(email, code) {
      try {
        const { error } = await client.auth.verifyOtp({ email, token: code, type: "email" });
        if (!error) return { ok: true };
        if (error.status === 429) return { ok: false, code: "rate_limited" };
        // 403 otp_expired covers a wrong, used and expired code alike.
        if (error.status && error.status < 500) return { ok: false, code: "invalid_code" };
        console.error(`Sign-in code failed: ${error.code ?? error.status} ${error.message}`);
      } catch (cause) {
        console.error(`Sign-in code failed: ${describeCause(cause)}`);
      }
      return { ok: false, code: "unavailable" };
    },

    async signOut() {
      await client.auth.signOut({ scope: "local" });
    },
  };
}

type Claims = { sub: string; email?: string };

/** One row of `whoami()`: the newer function is not in the generated types yet. */
type WhoamiRow = { org_id: string; org_name: string; role: string; frozen: boolean | null; plan: string | null };

/** The plan ended: the member keeps signing in but holds the viewer's read-only rights (a technician keeps their own). */
function memberOf(claims: Claims, row: { org_id: string; org_name: string; role: string }, frozen: boolean, plan?: string | null): CurrentMember {
  const role = row.role as MemberRole;
  return {
    status: "member",
    userId: claims.sub,
    email: claims.email ?? "",
    orgId: row.org_id,
    orgName: row.org_name,
    role: frozen && role !== "technician" ? "viewer" : role,
    billingRole: role,
    frozen,
    ...(plan === undefined ? {} : { plan }),
  };
}

/** The three reads `whoami()` replaces, kept for a database that does not have it yet (the migration is applied by hand). */
async function memberInThreeReads(client: Client, claims: Claims): Promise<CurrentMember> {
  const { data: rows, error } = await client
    .from("memberships")
    .select("org_id, role, orgs(name)")
    .eq("user_id", claims.sub)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw new Error(`Supabase error ${error.code}: ${error.message}`);

  const row = rows[0];
  if (!row) return { status: "no_membership", email: claims.email ?? "" };
  // A failed freeze read leaves the role as it is.
  const { data: frozen } = await client.rpc("my_org_frozen");
  return memberOf(claims, { org_id: row.org_id, org_name: row.orgs.name, role: row.role }, frozen === true);
}

/**
 * `accessToken` is for a caller with no cookie session (the MCP endpoint): the same verified-claims check, on the bearer token.
 * After the claims, one `whoami()` call answers the membership, org name, freeze and plan; if it fails (for example before its
 * migration is applied) the member is read the older way, in three round trips, with no plan.
 */
export function supabaseMemberDirectory(client: Client, accessToken?: string): MemberDirectory {
  return {
    async currentMember() {
      // getClaims verifies the token; getSession would trust the cookie as sent (door 5).
      const { data } = await client.auth.getClaims(accessToken);
      const claims = data?.claims as Claims | undefined;
      if (!claims) return { status: "signed_out" };

      const { data: rows, error } = await (client as unknown as SupabaseClient).rpc("whoami");
      if (error) {
        console.error(`Reading the member in one call failed: ${error.code}`);
        return memberInThreeReads(client, claims);
      }
      const row = (rows as WhoamiRow[] | null)?.[0];
      if (!row) return { status: "no_membership", email: claims.email ?? "" };
      return memberOf(claims, row, row.frozen === true, row.plan ?? null);
    },
  };
}
