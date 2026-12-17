import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions, migrateSessionCookies } from "./cookie-domain";
import type { Database } from "./database.types";

/**
 * Reachable without a session, exactly (door 1). `/pricing` is the public price page (pricing-page door 1); the rest of
 * the marketing site (public-site) is the front door: home, product, demo, trades, about, FAQ, contact and register.
 * Exact paths, so no `/pricing/...` route is public by accident.
 */
const PUBLIC_PATHS = ["/", "/login", "/auth/confirm", "/pricing", "/modules/technical-reports", "/platform", "/product", "/demo", "/trades", "/about", "/faq", "/contact", "/register", "/register/success", "/terms", "/privacy", "/security", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/api/health", "/api/mcp", "/api/site-agent", "/developers", "/field-reports.webmanifest", "/sw.js", "/offline.html", "/field-reports-offline"];
/**
 * Whole subtrees reachable without a session: the customer's address is `/review/<token>` and `/review/<token>/pdf`,
 * the customer signs at `/sign/<token>` (signature-provider door 7), and n8n's signed callbacks post to
 * `/api/automation/notify` (outbox-dispatch door 6), and DocuSeal's signed webhook posts to `/api/webhooks/docuseal`
 * (signature-webhook door 4).
 */
const PUBLIC_PREFIXES = ["/review/", "/sign/", "/report-confirm/", "/api/automation/", "/api/webhooks/", "/concepts/", "/.well-known/", "/api/v1/"];
/**
 * The first segment of every address that needs a session: the signed-in app (`app/(app)/*`), the first-run setup, the
 * OAuth consent, the API and the auth routes. A signed-out visitor on one of these is sent to sign in. Any other address
 * that is not public is unknown, so it gets the public 404 instead of a sign-in page that implies something is there.
 * `session-sections.test.ts` fails when a folder under `app/` is in neither this list nor the public ones.
 */
export const SIGNED_IN_SECTIONS = [
  "agreements",
  "assets",
  "contacts",
  "contracts",
  "customers",
  "imports",
  "members",
  "pipeline",
  "reports",
  "search",
  "settings",
  "sites",
  "technical-reports",
  "templates",
  "setup",
  "oauth",
  "api",
  "auth",
] as const;
const SIGN_IN_PATH = "/login";
const HOME_PATH = "/pipeline";

/** True when the address is reachable without a session. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** True when the address sits in a section that needs a session. */
export function needsSession(pathname: string): boolean {
  const section = pathname.split("/")[1] ?? "";
  return (SIGNED_IN_SECTIONS as readonly string[]).includes(section);
}

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/**
 * Where a request goes before its page: `null` to carry on, else the sign-in page (signed out, in a signed-in section) or
 * home (signed in, on sign-in). A signed-out visitor on an unknown address carries on to the public 404.
 */
export function redirectTarget(pathname: string, signedIn: boolean): string | null {
  if (signedIn) return pathname === SIGN_IN_PATH ? HOME_PATH : null;
  if (isPublicPath(pathname)) return null;
  return needsSession(pathname) ? SIGN_IN_PATH : null;
}

/**
 * Refreshes the Supabase session on every proxied request, so Server Components (which cannot write
 * cookies) always read a valid token, then sends signed-out visitors to /login.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  // Literal process.env reads, so Next inlines the NEXT_PUBLIC_ values.
  const url = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(url, key, {
    ...authCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        cacheHeaders = headers;
        Object.entries(headers).forEach(([header, value]) => response.headers.set(header, value));
      },
    },
  });

  // Nothing between createServerClient and getClaims: getClaims is what refreshes the token (door 5).
  const { data } = await supabase.auth.getClaims();

  const expiredHostCookies = data?.claims ? migrateSessionCookies(request, response) : [];
  const target = redirectTarget(request.nextUrl.pathname, Boolean(data?.claims));
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  expiredHostCookies.forEach((line) => redirect.headers.append("set-cookie", line));
  Object.entries(cacheHeaders).forEach(([header, value]) => redirect.headers.set(header, value));
  return redirect;
}
