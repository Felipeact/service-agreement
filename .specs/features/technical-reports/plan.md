# Technical reports

Design: [docs/service_pacts_technical_reports/](../../../docs/service_pacts_technical_reports/) (seven mockups, Field Protocol). Concept: [CONTEXT.md](../../../CONTEXT.md) "Technical reports". The PRD (`/prd-generator`, `docs/prd/`) is the owner's to run; this plan is the build order.

## Problem

Contractors sell and sign maintenance agreements here, but nothing proves the work was done. Technicians write reports in other tools or on paper, which is slow, and documentation time gets billed to the client. We want a report a technician makes on a phone in minutes (spoken or typed description, units, photos, the sold-scope checklist), that the client signs or confirms, and that exports anywhere.

Hard rules from the owner (2026-12-12):
- **Not tied to a visit.** Decision 23 stands (no scheduling, no visit tracking). A report has a work date and an author, nothing more.
- **Not attached to anything.** Customer, site, agreement and equipment links are optional shortcuts. The report stores its own snapshot of client, site, units, checklist and work date, so it stands alone and a signed report never changes when a record is edited later.
- **A module, sold by contact sales** as an add-on to Service Pacts or on its own (a reports-only org). It is an entitlement, not a plan tier (amends decision 20).
- **A technician role** that sees only its own reports and no money.
- **Export** to other systems: PDF, JSON (schema 1), CSV, then API/MCP reads and a webhook.

## Flow

1. Sales turns the module on for an org: service role inserts `org_modules(org_id, 'technical_reports')` (slice 2). Nothing else enables it; no Stripe.
2. A member opens `/technical-reports` -> `page.tsx` (server) -> `_data-access` asks `public.has_module('technical_reports')` and the reports the role may see -> list. No module: the "isn't on" state (mockup 07).
3. New report -> `_actions/create-report` validates with `validateReportDraft` (domain), writes through `public.save_report_draft` (checks module, role, ownership, draft status) -> snapshot rows. Linking pre-fills from `public.report_prefill_*` functions that return client, units and scope **without prices**.
4. Edit a draft any number of times (autosave on the phone; offline queue in slice 10).
5. Send -> `public.send_report(id, signoff)` checks `readyToSend`, sets the status (`sent`, `awaiting_confirmation` or `signed_on_site`), stamps who and when, freezes the rows (trigger), enqueues the email through the outbox.
6. Client confirms through `/report-confirm/<token>` (public, 43-char token, hashed at rest, expires after 14 days) -> `confirmed`, with timestamp.
7. A correction -> `public.create_report_version(id)` copies to a new draft, version + 1; the signed one stays and shows "superseded".
8. Every step writes `technical_report_events` (created, edited, signed, sent, viewed, confirmed, exported).

## Slices

Each slice is one reviewable commit group with its own tests; the full suite runs after each.

| # | Slice | Exit |
| --- | --- | --- |
| 1 | Domain: states, validation, checklist-from-scope, permissions, export schema, CSV safety (`web/domain/technical-reports`) | Vitest green. **Done 2026-12-12** |
| 2 | Database foundation: `org_modules`, report tables, RLS, immutability trigger, audit events | Draft migration + SQL recipe written; owner applies, recipe passes |
| 3 | Technician role and fail-closed read isolation (see Risk 1), prefill functions without prices | Recipe proves a technician reads zero rows of every other tenant table |
| 4 | Storage: private buckets for photos, signatures, PDFs; signed URLs; type and size checks; GPS metadata removed | Upload and cross-tenant tests |
| 5 | App screens: list, new (5 steps), detail, module-off state, nav item (page structure from AGENTS.md) | Playwright 375/768/1440 with touch |
| 6 | PDF (`DocumentRenderer`), email, public confirm page, expiring link | Link tests: expiry, reuse, wrong token |
| 7 | Export: JSON, CSV, API and MCP read tools gated by module, webhook through the outbox | Contract test on schema 1 |
| 8 | Public product page and Contact sales (no price) | Copy scan, Playwright |
| 9 | AI: dictation to draft, checklist suggestions, nameplate reading | Needs the speech-to-text decision |
| 10 | Offline drafts on the phone (local queue, sync, conflict rule) | Offline test |
| 11 | Deficiency to draft quote; capture sessions and glasses (later) | Separate plan |

## Risks

1. **A technician would read everything.** Today every select policy uses `private.is_org_member`, and a new role is a member, so a technician would read customers, agreements, prices and contracts. Fix, fail closed: slice 3 redefines `is_org_member` to exclude `technician`, then adds narrow technician policies (customers, sites, assets and the type checklists carry no prices) and price-free prefill functions. The recipe loops over every tenant table and fails if a technician can read an unlisted one.
2. **Immutability must live in the database**, not only in the UI: a trigger rejects updates and deletes on a non-draft report and its child rows, and a new version is the only path.
3. **Cross-tenant guessing.** Composite `(id, org_id)` keys as elsewhere; confirm links carry a random token, never an id; storage keys start with the org id and the policy checks it.
4. **Privacy (PIPEDA, LGPD).** Reports hold personal data of site contacts. Need a retention rule and a delete-on-request path (a signed report is immutable, so deletion needs an owner-approved, audited exception). Photos have GPS removed before storage. Open for the owner.
5. **Existing features.** The `Role` type and the DB role check gain a value; every exhaustive use must be found (slice 3 lists them before changing). The sidebar and middleware paths gain `technical-reports`.
6. **AI honesty.** The model proposes, the technician accepts; no reading, tick or fact is added unseen. A signed report must say which text was AI-drafted? (open).

## Open decisions for the owner

- Speech-to-text vendor, or record audio and use a model (new dependency or service; needs approval, licence and privacy check).
- Image handling for GPS removal: canvas re-encode in the browser, or `sharp` on the server (new dependency).
- Retention period and the deletion path (Risk 4).
- Whether estimators and viewers see reports (the mockup assumes not).
- Whether a technician seat is the $19 seat or part of the module price.
