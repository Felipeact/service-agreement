# Roadmap: Service Pacts micro-SaaS

A multi-tenant SaaS for trades and service businesses that maintain things on a recurring schedule. HVAC and mechanical contractors are the first trade; plumbing, electrical and others follow (see [Trades and packs](#trades-and-packs)). It imports a customer's list of equipment (or other serviced items), builds a recurring service agreement for review, tracks it until the customer accepts or refuses it, then turns the accepted agreement into a contract for e-signature. n8n automates the steps in between.

Tenant branding (legal name, address, phone, logo, terms) comes from each tenant's settings. No company name is hard-coded, and seed or demo data uses a fictitious company.

## Product overview

The working name is "Service Pacts" (the brand is undecided). This section says what the product is, who buys it, how a deal moves, how signing works and what it costs. It describes the plan, not what is shipped; the phases below say what is built. There are no customers, testimonials or measured results yet, so none are claimed here.

### What it is

A web app that takes a trade contractor from a customer's list of equipment to a signed recurring service contract. The office imports the list, reviews a priced agreement built from it, sends it, follows it up and, once the customer accepts, sends the contract for signature. Reminders and emails run on their own.

### Who it is for

- **Buyer and daily user:** the owner, estimator or office manager of a small or mid-sized trade contractor that services things on a schedule. HVAC and mechanical first; plumbing, electrical and others follow (see [Trades and packs](#trades-and-packs)).
- **Not for:** large field-service suites (dispatch, GPS, payroll), or project and construction contracts (decision 1).
- **Customer side:** the facility or property manager. No account, no app to learn; they get a link.

### How a deal moves

| Step | What happens | Who |
|---|---|---|
| 1. Import | Upload the customer's Excel, CSV, Word or PDF. Claude extracts the rows, the app maps them to the tenant's equipment types, and the estimator fixes doubts in a review grid | Estimator |
| 2. Build | Price lines (visits per year × cost per visit), visit months on a 12-month grid, "Service included" built from the types on site, term dates, default terms | Estimator |
| 3. Send | An email with a review link is sent; the branded PDF is on the review page. Reminders go out on day 3 and day 7 unless the customer has viewed or decided | Automatic (n8n) |
| 4. Decide | The customer views, downloads, accepts, refuses (reason required) or requests changes. A change request opens a new version | Customer |
| 5. Sign | The accepted version becomes a contract. The customer signs, then the contractor countersigns | Customer, owner |
| 6. Renew | Near the end of the term, a low-CPI contract renews on its own with the increase applied; a high-CPI one becomes a renewal draft for staff | Automatic, staff |

Throughout, the pipeline shows every deal by stage and age, so nothing sits unnoticed.

### What the customer sees

Everything customer-facing carries the contractor's name, logo and accent colour: the review page, the PDFs, the emails and the signing page. The product's own name does not appear. The customer needs no account and uses a magic link.

### E-signature

- **Flow:** staff send a pending contract for signature. The customer signs on a branded `/sign/<token>` page with the signing form embedded. An owner or admin then countersigns inside the contract page. The status moves to `completed` only when both have signed.
- **Provider:** DocuSeal through the API, behind `SignatureProvider`, so the provider can change without touching the app. Our database holds the contract wording and the status; DocuSeal places the signature and date fields (decision 16).
- **Evidence:** the signed PDF and the audit log (who, when, from where) are stored with the contract, and each automated action is written to the event log. The DocuSeal webhook, signed PDF storage and audit log are still open in Phase 4.
- **Legal:** at launch the product targets Canada outside Quebec, where e-signature law follows the UECA model. Each tenant owns its contract wording and confirms validity under its province with its own lawyer. Starter wording is a customizable starting point, not legal advice, and the product does not commission a lawyer review of it (decision 14, amended 2026-11-16).
- **Cost to us:** DocuSeal's API needs a Pro seat (US$20 a month, or US$200 a year) plus US$0.20 per completed document. A document signed by several parties counts once, and the sandbox is free.

### Pricing

Price points were set by the owner on 2026-11-13 (decision 10), in CAD. Revisit them with the pilot contractor.

| Plan | Per month | Live agreements | AI imports a month | Seats included |
|---|---|---|---|---|
| Starter | $79 | 15 | 10 | 2 |
| Team | $149 | 60 | 40 | 5 |
| Business | $299 | 200 | 120 | 10 |

- **Axis:** plans limit volume and include some seats; every seat beyond that is $19 a month in CAD, one price for all plans (decisions 10 and 20, set 2026-11-13). Features, templates and reports are the same on every plan. What counts as a "live agreement" is defined in Phase 5.
- **Billing:** no free trial (decision 8 was reversed on 2026-11-13). The card is charged at Checkout, then monthly or yearly: the annual option (20% off) shipped on 2026-11-22. Stripe handles Checkout, the Customer Portal and failed-payment retries. A company whose subscription ends (canceled, unpaid or expired) can still sign in but its workspace is read-only until it renews from Billing; nothing is deleted, and an org with no subscription record (the demo org) is never frozen.
- **Cost floor per tenant (third-party figures, unchecked against Stripe's own page):** Stripe takes about 2.9% + C$0.30 per card payment, and Stripe Billing adds about 0.7% on US pricing. On a $149 plan that is about $6 a month. Each completed signature costs about US$0.20. Claude extraction is the cost to measure: tokens are recorded per import job (built 2026-11-13, see Phase 5) so the allowances can be sized from real numbers with the `ai-pricing` skill; until a pilot has produced some, the figures are estimates (about $0.20 to $0.25 per 100-row chunk on `claude-opus-5-5`).
- **Where it sits:** the market anchors below are third-party reports that disagree with each other; check each vendor's page before quoting them.

| Product | Reported price | Note |
|---|---|---|
| Jobber | About US$49 to US$199 a month for Core, Connect and Grow | Field-service suite for home-service trades |
| Housecall Pro | About US$59 to US$299 a month on annual billing, 1 to 8 users included | Charges for extra users; 14-day trial |
| ServiceTitan | About US$250 to US$500 a technician a month, plus setup | Quote-only; built for large shops |

Our position is a single-job tool priced below the suites, with a few seats included and a flat fee for each extra one. It does not replace a field-service suite; scheduling and dispatch stay in the suite.

### Not in the product

Dispatch and GPS, visit scheduling (who performs which visit, and when), payroll, project or construction contracts, and any per-estimator ranking (decision 18). (A Word-style template editor was taken in scope on 2026-11-23, decision 12.) Quebec is a later, separate item.

## Stack

| Concern | Choice | Why |
|---|---|---|
| Web app | Next.js 16 (App Router), React 19, Tailwind 4 | Already scaffolded in `web/` |
| Data, auth, files | Supabase (Postgres + RLS, Auth, Storage) | Shared schema, `org_id` on every row, isolation enforced by RLS |
| Automation | n8n, self-hosted on Railway (Postgres-backed) | The app owns state; n8n owns emails, reminders and timing. Customers never see or build workflows |
| E-signature | DocuSeal API, behind `SignatureProvider` | Free sandbox, about $0.20 per completed document, `form.completed` webhook, React embed. DocuSeal places signature and date fields only; template content lives in our database (see [Document templates](#document-templates)). Its embedded template builder is a Pro feature and is not used |
| Document extraction | Claude API (PDF input + structured outputs), behind `AssetExtractor` | Handles messy tables; JSON-schema output |
| PDF generation | `@react-pdf/renderer`, behind `DocumentRenderer` | Serverless-friendly, no headless Chrome |
| Email | Resend, domain `felipeviana.com` | Transactional email |
| SaaS billing | Stripe (subscriptions, Checkout, Customer Portal) | Idempotent webhook handling |
| Design workflow | `/frontend-design` and `/shadcn` skills, with `docs/DESIGN.md` (Field Protocol) as the source of truth | Replaced Impeccable on 2026-11-21; the root DESIGN.md and `.impeccable/` are retired |
| UI kit and forms | shadcn/ui on Radix, React Hook Form, Zod | The standard in `cursor/rules/rules.mdc`; every form and server action input is validated with a Zod schema (Phase 0.6) |
| Page structure | `page.tsx` (server) with `_components`, `_actions`, `_data-access` per route | `cursor/rules/page-rules.mdc`; thin adapters over `web/application` use cases (Phase 0.6) |
| Tests | Vitest for unit and integration, `npm run test:db` for SQL, Playwright MCP live (nothing committed) | See `AGENTS.md` |

## Modules

| # | Module | Scope | Phase |
|---|---|---|---|
| M1 | Tenancy & access | Orgs, members, roles (owner, admin, estimator, viewer), magic-link auth, RLS | 1 |
| M2 | Company profile & branding | Legal name, address, phone, logo, accent colour. Default terms: repair discount %, CPI cap %, cancellation notice days, payment days, governing province, tax note. Renewal terms: default term months, renewal notice days (30), CPI renegotiation threshold % (5) | 1, 3.5 |
| M3 | Customers, contacts, sites | Client company, designated site contact (their email approval counts as written approval), site addresses. Contact roles (site, billing, approver). Deactivating sites and customers | 1, 3.5 |
| M4 | Asset register | Assets per site: asset type, unit #, type/model, location/access, source (manual or import). Deactivating assets and linking a replacement to the unit it replaces. Photos and attachments | 1, 3.5 |
| M5 | Asset import | Upload Excel, CSV, Word or PDF, extract, normalize types, review, commit | 2 |
| M6 | Maintenance task library | About 40 equipment types with checklists, editable per tenant and snapshotted into each agreement version. Default visit months per equipment type, and seasonal tasks that apply only to some visits. Adding, renaming and removing types | 1 (seed), 3.5, 4.5 **The `/task-library` screen was removed on 2026-11-10 at the owner's request; the data and readers stay, and nothing edits a type in the app now.** |
| M7 | Agreement builder | Visit frequency, service price lines (visits/yr × cost/visit), "Service included" built from the asset types on site, equipment list by type, versions. Each line covers equipment types and has its own visit months. Term dates, version comparison and history | 3, 3.5 |
| M8 | Document generation | Tenant-branded agreement and contract PDFs | 3 |
| M9 | Customer review portal | Magic link with no customer account. The customer can view, download, Accept, Refuse (reason required) or Request changes. Records when it was viewed | 3 |
| M10 | Contract & e-signature | Contract built from the accepted version, client signs then the tenant countersigns, signed PDF and audit log stored | 4 |
| M11 | Status engine & pipeline | Pure state machine. Every transition writes an event and an outbox row. Dashboard by status and age. Pipeline cards by site, with $ totals per stage and an "Expiring soon" view | 1, 3.5 |
| M12 | Automation (n8n) | Outbox events go to n8n (HMAC-signed). n8n calls back app endpoints with idempotency keys | 3–4 |
| M13 | Email | Portal links, reminders, signed copies | 3 |
| M14 | SaaS billing & onboarding | Public pricing page, Stripe plans per tenant, plan limits, workspace provisioning from the Stripe webhook, setup screen on first login | 5 |
| M15 | Audit, files, security | Org-scoped storage, event log, portal rate limits, Supabase advisors clean | 1+ |
| M16 | Post-contract operations | Annual CPI adjustment, renewals and cancellations, mid-term amendments. No deficiency reports, visit scheduling or per-visit invoicing (decision 23) | 6 |
| M17 | Design system & UX | PRODUCT.md, variant mockups (three directions plus the category standard), the chosen direction recorded in `docs/DESIGN.md` (Field Protocol, since 2026-11-21; the root DESIGN.md and `.impeccable/` are retired), tokens and components | 0.5 |
| M22 | Standards migration | Move every existing page to the page structure, shadcn, React Hook Form and Zod, and roll the Field Protocol look out to every screen and customer-facing surface | 0.6 |
| M18 | Trades, packs & vocabulary | Starter packs per trade (types, checklists, default months, synonyms, extraction context), a per-org label for the serviced item ("Equipment", "Areas", "Stations"), per-org synonyms, catalog drafted by Claude for other trades | 4.5, 5 |
| M19 | Document templates | Tenant-owned agreement and contract templates built from text blocks with merge variables and fixed system blocks, versioned and frozen into each agreement and contract | 5.5 |
| M21 | Public site | Marketing front door at `/`: home, product, demo, trades, pricing, about, FAQ, contact and register. Sample-data visuals, no invented proof. Sign-in is a link | 5 |
| M20 | Reporting | Tenant reports from `events` and agreements: recurring revenue, funnel, win rate, aging, loss reasons, renewals, revenue breakdown, CSV export | 5.6 |

## Status model

The **agreement** (the proposal for review) moves through these states:
- `draft` is shown as "In progress".
- `draft` → `sent` ("Sent to customer").
- `sent` → `accepted`, `refused` or `changes_requested`.
- `changes_requested` → `draft` as a new version.
- `sent` → `expired`.
- `draft` or `sent` → `withdrawn`.

The **contract** (sent for signature) moves through these states:
- `pending_signature` → `client_signed` → `completed` ("Completed", meaning both parties signed).
- `pending_signature` or `client_signed` → `declined` or `voided`.

The pipeline shows one stage for each deal: **In progress → Sent to customer → Accepted (awaiting signature) → Completed**, with **Refused** as the exit. Each card is titled with the site, with the customer underneath, since an agreement belongs to one site.

## Cadence

Visit months are set per site and per type of service. HVAC can be serviced in March, June, September and December while the boiler at the same site is serviced in October only.
- A service line covers one or more equipment types (for example "HVAC maintenance" covers RTU, AHU and split units) and holds its own visit months. The number of months is its visits per year.
- The builder picks months on a 12-month grid, with presets: quarterly, semi-annual (spring and fall) and monthly.
- Each equipment type in the task library has default months that prefill a new line.
- A checklist task can apply to some visits only, for example the cooling start-up in spring and the heating start-up in fall.
- The PDF and the portal show a visit schedule: each month and the equipment serviced in it.
- **Limit:** cadence is a 12-month grid, so it cannot say "every week" or "every other week". Trades that work weekly (janitorial, landscaping, pest control) need a second cadence kind. That waits for a first customer who needs it (Phase 6).

## Term and renewal

A contract has a start date and a term (12 months by default), from which its end date follows. It renews by default:
- **CPI below the renegotiation threshold (5% by default, a tenant setting):** the contract renews for another term with the CPI increase applied, never above the CPI cap. The customer is notified 30 days before the end date. Nobody signs again.
- **CPI at or above the threshold:** the contract does not renew on its own. 30 days before the end date the app creates a renewal draft and flags it for staff. Staff negotiate, and the customer signs a new agreement.

A renewal is a new agreement linked to the one it renews (AG-1012 renews AG-1004), not another version of it, so each contract term keeps its own history. Until Phase 4 ships, the term runs on the accepted agreement and moves to the contract once there is one.

## Deactivation

Sites, customers and assets are deactivated, never deleted, so their history and past agreements stay readable.
- Inactive records are hidden from lists by default, with a "Show inactive" filter. An inactive site cannot start a new agreement.
- Deactivating a site withdraws its draft or sent agreement. A site with a live contract cannot be deactivated until the contract is cancelled, with the cancellation notice days applied.
- Deactivating a customer deactivates all of their sites.
- A removed asset can be linked to the unit that replaces it.

## Asset import pipeline

1. **Upload:** xlsx, csv, docx or pdf goes to Supabase Storage, and an `import_jobs` row is created.
2. **Parse by format:**
   - xlsx/csv: SheetJS rows plus a header heuristic.
   - docx: `mammoth` converts it to text.
   - pdf: sent straight to Claude as PDF input.
3. **Extract:** a Claude structured output returns `{asset_type_raw, unit_no, type_model, location, confidence, source_ref}` for each row.
4. **Normalize:** a synonym table maps each type to the catalog, for example "Rooftop unit" → RTU and "MAU" → MUA. Types that don't match are flagged.
5. **Review grid:** edit rows, merge duplicates, map unknown types.
6. **Commit:** rows are written to `assets`, and the job keeps a record of each row.

## n8n workflows

The app is the source of truth for status. DocuSeal webhooks go to the app, not to n8n. n8n execution IDs are written back to the event log as audit evidence.

| ID | Trigger | Action |
|---|---|---|
| W1 | `agreement.sent` | Email the portal link. Remind on day 3 and day 7 unless the agreement is viewed or decided |
| W2 | `agreement.accepted` | Call the app to generate the contract and send it for signature. Notify the owner |
| W3 | `agreement.refused` / `changes_requested` | Notify the estimator with the reason |
| W4 | `contract.completed` | Email the signed PDF to both parties. Notify internally |
| W5 | Daily cron | Remind on stale items: unviewed after 7 days, unsigned after 5 days |
| W6 | Contract anniversary | Propose the annual CPI adjustment, capped by the contract (Phase 6) |
| W7 | Daily cron, 30 days before a term ends | CPI below the threshold: notify the customer of the auto-renewal and the new price. At or above it: create the renewal draft and notify staff (Phase 3.5) |
| W8 | Daily cron | Expire sent agreements past their validity date (`sent` → `expired`) and notify the estimator (Phase 3.5) |

## Trades and packs

The product's shape is **a serviced item, a checklist for it, and a cadence**. "Equipment" is the HVAC name for the item; the same model fits areas (janitorial), zones (landscaping), stations (pest control) and pools. The schema is already neutral: `asset_types`, `asset_type_tasks` and `default_visit_months` are per-org tables. What is HVAC today is the content (the 40-type catalog), the synonym table in code, the extraction prompt, and some copy.

- **Boundary:** recurring service on a site with a list of things, a checklist and a cadence. Project work (construction) and one-off contracts are a non-goal, because they need a different scope model (milestones, change orders, progress billing, holdbacks).
- **Pack:** data, not code. It holds asset types with checklists and default visit months, a synonym list, a one-line trade context for the extraction prompt, and a starter agreement and contract template. `private.seed_org_catalog(org, pack)` copies a pack into an org; from then on the org owns its copy.
- **Starter packs:** HVAC (the existing catalog), plumbing and electrical first. Safety-critical trades (fire, elevators) need a practitioner to review the pack before it ships.
- **Several trades per tenant:** allowed. Types are per-org rows, so picking two packs seeds both. The vocabulary comes from the first.
- **Other trades:** the tenant describes the trade, or uploads their current proposal, and Claude drafts a catalog (types, checklists, default months) that the tenant reviews. Drafts take too long for a webhook, so they run from the setup screen.
- **Vocabulary:** one per-org label for the serviced item drives the UI, PDFs and portal. No per-trade wording beyond that.
- **Per-org synonyms:** the synonym table moves from code (`SYNONYMS` in `web/domain/imports`) to data, per pack and per org. The extraction prompt takes the trade's context instead of the fixed "HVAC and mechanical" sentence.
- **Geography:** Canada outside Quebec at launch. Quebec has its own e-signature framework and language rules; add it as a separate item with counsel.
- **Cleanup:** HVAC wording in `app/layout.tsx`, PRODUCT.md and the demo seed becomes trade-neutral where it describes the product rather than the demo tenant.

## Onboarding

Public site, then register (trades and plan), then Stripe, then a ready workspace on first login:

1. The public site (`/`) leads to `/pricing`, which shows plans only. A plan button opens `/register?plan=<key>`, where the visitor picks their trade (one or more, or "Other") and confirms the plan before Checkout, which charges the card at once (no trial). The trade rides on the Checkout session as metadata, and the Checkout email is the owner's identity.
2. The Stripe webhook (`checkout.session.completed`, idempotent on the event id) provisions the workspace in one transaction: the org and its `org_settings`, the seeded catalog for the chosen trades, the vocabulary, the Stripe customer and subscription ids, and an owner invitation for the Checkout email. For "Other" it creates an empty catalog with a flag.
3. Sign-in reuses the invitation flow (`/auth/confirm`, `accept_invitations`, the Before User Created hook). Provisioning runs as the service role, so it may create an org with an owner invitation, which the members page does not do.
4. The first login opens a short setup screen: legal name, province, accent colour, logo, a review of the starter catalog ("We set up 38 plumbing items"), a preview of the starter templates, and for "Other" the Claude draft with a review step.

Edge cases to design for: payment succeeded but the webhook is late (the success page polls, and "No workspace yet" says "Setting up your workspace"); a retried or duplicate webhook does nothing twice; a returning email that already belongs to an org, including a `+tag` variant of it, or a company name that already has a workspace (both refused with a clear message, since there is no org switcher; decision 9); a wrong trade choice (settings can add or remove packs later without re-seeding existing types). The Supabase Auth SMTP sender must be on the verified Resend domain before launch, or invitations reach only the account owner.

## Document templates

Agreement and contract wording becomes tenant-owned data. Today `contractClauses()` returns six hard-coded sentences. They are a starting point each tenant edits and has its own lawyer check; no product-side legal review blocks go-live (decision 14).

- **Where it lives:** in our database, not in DocuSeal. A template stored in DocuSeal would sit outside the version snapshot, so we could not show which text a signed contract carried. DocuSeal keeps one job: the signature and date fields, drawn by the renderer as text tags.
- **Blocks:** an ordered list. Text blocks (heading, paragraph, clause list) use merge variables from a fixed whitelist, such as `{{customer.name}}`, `{{term.start}}`, `{{terms.paymentDays}}`, `{{province}}` and `{{tenant.legalName}}`. System blocks (price lines, visit schedule, "Service included", equipment list, signatures) the tenant can move or hide, except the price table and the signature block, which stay.
- **Two kinds:** an agreement template (cover and intro text, which sections show, footer terms) and a contract template (clauses, then the fixed signature block).
- **Versioning:** a template edit makes a new immutable template version. A sent agreement or generated contract records the template version it used, as scope and terms freeze today. Editing a template never changes anything already sent.
- **Editor:** a Word-style page editor (TipTap) with live sections, fields, pictures and a preview page that renders the same PDF (amended 2026-11-23, decision 12; was a block editor). A contract can still be imported from DOCX or PDF.
- **Seam:** `buildAgreementDocument` and `buildContractDocument` already feed the agreement PDF, the portal and the contract PDF. Blocks replace the `clauses: string[]` field there.
- **Safety:** variables come from the fixed list only, rendering takes plain strings, and the editor states that the tenant owns their wording and that e-signature validity under provincial law is theirs to confirm.
- **Later:** "upload your existing contract" lets Claude split it into clauses and variables for the tenant to review.

## Reporting

Tenant reports for the contractor's owner and office, read from data that already exists (`events`, agreements, versions, lines). Read-only SQL functions or views with `security invoker`, so RLS isolates tenants, as `search_records` does. No separate warehouse. Dates use America/Vancouver, and a deal counts under the date of the event being measured (sent, decided, signed).

- **Headline:** recurring revenue (annual totals of agreements in term), pipeline value, win rate, average days to sign.
- **Funnel:** created, sent, accepted, signed, with counts, value and drop-off.
- **Aging and speed:** median time per stage and the oldest stuck items.
- **Losses:** refused, expired and withdrawn grouped by reason, each linking to its agreement.
- **Renewals:** contracts ending in 30, 60 and 90 days, with value and type (auto or needs negotiation).
- **Revenue breakdown:** by customer and by serviced-item type, as of today (agreements in term now; amended 2026-11-15, a point-in-time figure has no range).
- **CSV export** on every table, and a useful empty state for a new tenant.
- **Rules:** win rate is per agreement, not per version. Automatic renewals (W7) are accepted without a customer decision, so they are excluded from win rate and left out of the figures (an automatic renewal has no customer decision, so it never appears in win rate or losses).
- **Access:** owners and admins see money; estimators see operational reports; viewers see none (decision 17). No per-estimator ranking in v1.
- **Not here:** the product's own SaaS metrics (MRR, churn, signups by trade). Stripe and product analytics cover those; onboarding only has to store the trade on the org.
- **Not planned:** visit workload and per-visit invoicing reports, since the product does not track visits (decision 23).

## Phases

When you complete a roadmap item, mark it done here **and** update `CONTEXT.md` with what was built (see `AGENTS.md`).

### Phase 0.5: Design system & UX (M17)
- [x] PRODUCT.md: users, positioning, constraints and principles (`/impeccable init`)
- [x] Visual direction variants with a kanban pipeline: Pipe Marker, Equipment Schedule, Departures Board and the category standard (`.impeccable/mocks/decision/`)
- [x] Chosen direction (category standard, benchmarked against Linear, Stripe Dashboard, Attio/HubSpot and Jobber/Housecall Pro) recorded as a seed DESIGN.md, plus the Pipeline surface brief
- [x] Tokens and base components (sidebar, page header, buttons, search input, status pill, kanban column and card) implemented in `web/`. Text input, select and the field error state moved to Phase 1
- [x] DESIGN.md regenerated from code with real tokens, and `.impeccable/design.json` written (`/impeccable document`)

### Phase 0.6: Standards migration (M22)
Decision 24. The Cursor rules (`cursor/rules/page-rules.mdc`, `rules.mdc`) and `docs/DESIGN.md` apply to every page, new and existing. Migrate one route group at a time; each one ships on its own.
- [x] Install shadcn (`components.json`, Tailwind 4), add Zod and React Hook Form (2026-11-22; components added by hand from `shadcn view` because the CLI tried to install an npm package named `cn`; `web/.npmrc` sets `allow-remote=all` so npm 12 can fetch the pinned `xlsx` tarball)
- [x] Map the `docs/DESIGN.md` tokens (colours, Inter, radii, shadows, tabular numerals) into `web/app/globals.css`; the navy shell was kept at first and replaced by the white Floating Panel sidebar the same day (2026-11-22)
- [ ] Replace hand-built primitives in `web/components` (button, inputs, select, dialog and so on) with shadcn equivalents where one exists. Done 2026-11-22: `Button`, `Input` (and `TextInput`, `Select`, `TextArea` share its field style), `StatusPill` on `Badge`, `EmptyPanel` on `Empty`. Left on purpose: the native `Select` (forms post native selects), the New agreement `<dialog>` (behavior pinned by tests), `ListPanel` and `StatCard`
- [x] Staff pages in `web/app/(app)` to the page structure: agreements, billing, contracts, customers, imports, kanban, members, motion, records, reports (2026-11-22, one route group per commit: Customers and Sites, Agreements and Pipeline, Templates and Contracts, Imports, Reports and Members and Settings and Billing, the record form pages and Search; every route reads through `_data-access`. Shared pieces stay in `web/components` on purpose: the record forms, the New agreement dialog, the job list, the logo field, billing, signing)
- [x] Customer-facing and account pages to the page structure: login, setup, register, review (portal), sign, auth (2026-11-22: review, sign and setup now read through `_data-access` with their components in the route; login, register and the auth confirm route read no data, so they already fit: a thin page, `_components`, `actions.ts`)
- [x] Public site to the page structure: home, product, demo, trades, pricing, about, FAQ, contact, privacy, terms, security. The Field Protocol look is done for the public site, sign-in and register (2026-11-22, shaders included). These pages read no data, so a `_data-access` or `_actions` folder would be empty; the eight mockup pages keep their content in `_components`, and About, FAQ, contact and the legal pages compose the shared site sections (`web/components/site`)
- [ ] Every form on shadcn inputs with React Hook Form and a Zod schema; every server action validates its input with Zod, checks auth and returns a typed result. Done 2026-11-22: customer, contact, site, asset, Settings, invite and sign-in forms (browser check through `domainSchema` over the existing domain validators; the server actions stay the authority). and the import row editor. Not converted, on purpose: the template and contract-wording editors (a nested block layout with drag and drop), the billing card, plan-change and renew forms (they confirm through Stripe's own elements), the register form (its messages are the mockup's fixed copy) and the per-member role form (one select)
- [x] Choose the staff-app design and port it: concept B "Floating Panel" (white floating sidebar, tinted board columns, Expiring soon kept as the sixth column), done 2026-11-22; the A and C layouts are no longer used
- [x] Private-pages design chosen (B, Floating Panel, 2026-11-22) and the real pages rebuilt to it
- [ ] Delete the previews at `/concepts/app` (`web/app/concepts/app/`) once the owner has confirmed the real pages
- [x] Rebuild every real page from the approved "Floating Panel" preview (2026-11-22): tokens, shell, Pipeline with Expiring soon, agreement layout, customer and site headers, filters
- [x] Rich template editor, slice 1 (2026-11-22): theme (colour and font), text style (align, bold, italic) and tables, in the editor, both PDFs and the customer page. Needs the owner to apply migration `20261122100000_template_design` before a designed template can be saved; run `npm run test:db template_design`
- [x] Word-style template editor and preview page (2026-11-23, `docs/prd/word-style-template-editor.md`): a blank Letter page with text styles, colours, sizes, fonts, lists, tables, pictures, the company logo, fields and live sections (price lines, visit schedule, service included, equipment, terms, signatures), Edit and Preview on sample or real data, preview pages for saved templates; both the agreement templates and the contract wording. Needs the owner to apply migrations `20261122100000_template_design` then `20261123100000_rich_templates` before a designed page can be saved or a picture uploaded; run `npm run test:db rich_templates`
- [x] Choose one of the three editor designs at `/concepts/template-editor/a|b|c`: the owner chose A, Ribbon, with the header edited on the page (2026-11-23); final preview at `/concepts/template-editor/final`
- [x] Build the final preview into the real editor (2026-11-23: the header is stored as page content, drawn in both PDFs and on the customer page, first page or every page; migration `20261124100000_rich_template_header` applied by the owner; concept folder deleted; live pass at 375, 768 and 1440 px with touch)
- [ ] Word-style editor, later: columns, page background, free headers and footers, merged cells, starter designs per trade, removing unused uploaded pictures
- [x] Every staff page copied block by block to design B (2026-11-22): shell with a hideable sidebar (Ctrl or Cmd + B), Pipeline, Agreements, agreement page, Customers, Sites, Templates, Imports, Reports, Search, Settings, Members and the framed modals (`modal.tsx`)
- [ ] Floating Panel look on the portal, signing page, PDFs and emails (the tenant accent leads there). Staff pages are done (line above). Next: the portal, signing page, PDFs and emails
- [ ] Per route group: Playwright validation at 375, 768 and 1440 px, a CONTEXT.md entry, and `web/boundaries.test.ts` still passing

### Phase 1: Foundation
- [x] Supabase project and `0001_init` migration (orgs, memberships, settings, customers, contacts, sites, asset types/tasks, assets, agreements, service lines, contracts, events, outbox) with RLS on every table
- [x] Seed the equipment-type catalog and task library from the proposal template, with a fictitious demo org
- [x] Pure domain layer: agreement and contract state machines, pipeline stage, money in integer cents
- [x] Ports (repositories, `Clock`) and Supabase adapters, plus a composition root. Each transition writes its status, event and outbox row in one transaction; the outbound `EventPublisher` (outbox to n8n) moved to Phase 3 with W1
- [x] Auth (magic link) and the `proxy.ts` session refresh (proven live 2026-10-26: emailed link, demo owner, sign out; custom SMTP via Resend)
- [x] Screens built to DESIGN.md: dashboard, customers, customer detail, site asset register, company settings
- [x] Form control `Select`, built with the company settings form (`TextInput` and the field error state shipped with auth)
- [x] Vitest unit tests, RLS isolation check, Playwright validation: `npm test`, `npm run test:db` (every SQL test, rolled back), security advisors clean apart from two accepted findings, and the signed-in journey validated live at 1440 and 375 px
- [x] Customer, site and asset forms: staff add and edit customers, contacts, sites and assets by hand (M3, M4 `source: manual`)

### Phase 2: Asset import
- [x] Upload to Storage and import jobs
- [x] xlsx/csv, docx and pdf parsers behind `ImportParser`, whose output `AssetExtractor` consumes
- [x] Claude structured extraction and type normalization
- [x] Review grid and commit

### Phase 3: Agreement & customer review
- [x] Agreement builder with versions and service price lines
- [x] "Service included" generated from the asset types on site
- [x] Agreement PDF
- [x] Customer review portal (Accept, Refuse, Request changes), with the staff Send action and the terms frozen at send. Live halves of four checks accepted as an author-side run (2026-10-28)
- [x] Outbox dispatcher (the database dispatches the outbox to n8n, HMAC-signed), n8n W1, W3 and W5, plus transactional email. Live run 2026-10-30: n8n and the app on Railway, link email delivered through Resend (inbox confirmed)

### Phase 3.5: Cadence, terms, renewals and missing pages
- [x] Pipeline cards by site, with the customer underneath; search matches either. $ total per stage in the column header
- [x] Cadence: service lines cover equipment types and hold visit months; month grid and presets in the builder; default months per equipment type; visit schedule on the PDF and the portal
- [x] Seasonal tasks: a checklist task can apply to selected visits only
- [x] Term dates (start, term months, end) and tenant renewal settings (default term, notice days, CPI renegotiation threshold)
- [x] Renewal: auto-renew with CPI applied below the threshold; at or above it, a renewal draft linked to the agreement it renews. "Expiring soon" view and n8n W7
- [x] Proposal validity date and automatic expiry of sent agreements (n8n W8)
- [x] Deactivate sites, customers and assets, with the live-agreement and live-contract rules; asset replacement link
- [x] Versioning: compare two versions (lines, prices, months, equipment, annual total change); the reason for each version (the customer's change request or a staff note); who created it and its sent, viewed and decided history from `events`; mark the version that was sent and the one accepted
- [x] Agreements page: list with filters (status, site, expiring); enable the New agreement button on Pipeline
- [x] Sites & equipment page: every site across customers
- [x] Imports page: import job history
- [x] Task library page: view and edit checklists and default months per equipment type
- [x] Contact roles: site, billing and approver
- [x] Agreement activity timeline from `events`
- [x] Members page: invite and set roles (owner, admin, estimator, viewer). Live halves accepted as owner-run (2026-11-05); Verifier round 1 failed on test gaps that were closed, round 2 not run
- [x] Global search across customers, sites and unit numbers
- [x] A clean equipment list goes straight from New agreement to the agreement page; the review grid opens only when a row needs a person (2026-11-13, `commitCleanImportAction`; typechecked, no test of its own yet). The dialog also closes before it navigates, so it no longer stays open over the new page
- [x] PDF preview on the agreement page, drawn on demand and redrawn after an edit; phones get "Open in a new tab" (2026-11-13). Versions and Activity redesigned: the version on screen is marked, history and older events fold away (2026-11-13)

### Phase 4: Contract & e-signature
- [x] Contract generated from the accepted agreement version
- [x] `SignatureProvider` with a DocuSeal adapter and embedded signing. Staff send a pending contract for signature; the customer signs on a tenant-branded `/sign/<token>` page; the owner or admin countersigns inside the contract page. The status still moves only with item 3's webhook. Live run 2026-11-06 on the demo (sandbox key); countersigning is proven with the fake provider until item 3
- [x] Verified DocuSeal webhook, storage of the signed PDF and audit log. Built 2026-11-07 (`POST /api/webhooks/docuseal`, `contract_signed_documents`, AD-148, AD-149). Live run 2026-11-08 passed on production; it found that this DocuSeal account sends `combined_document_url: null` (signed PDF in `documents[0].url`), fixed by migration `20261108210000`. Verifier round 1 failed on one test gap (closed by C1822); two non-blocking SQL gaps stay open (a `completed` request receiving `form.declined`/`form.completed`; `anon` write refusal on `contract_signed_documents`)
- [x] n8n W2 and W4 (`.specs/features/contract-automation/`, AD-150 to AD-153): W2 makes the contract on accept and tells the owners, emails the customer's signer the signing link on Send; W4 emails both signers the signed PDF and audit log. Verifier round 4 PASS (42 of 42 checks), live run 2026-11-08 on production (migrations `20261108100000`, `20261108210000`, `20261108220000` applied; workflows imported and active in n8n)

### Phase 4.5: Multi-trade catalog (M18, M6)
- [x] Add, rename and remove equipment types in the task library, and reset a type to its pack. A new type gets a code made from its name, and the code never changes after that (frozen snapshots, `?type=` links and import matching all key on it); a rename changes the name only. Names are unique per org, ignoring case. A type can be removed only while no asset, service line or import row uses it
- [x] `seed_org_catalog(org, pack)`: the catalog template tables gain a pack, and the current 40-type catalog becomes the `hvac` pack. Each org type records the pack it came from, so "reset to pack" knows which template row to restore (null for a type made by hand). The one-argument call keeps working and defaults to `hvac`
- [x] Per-org vocabulary for the serviced item, used by the UI, PDFs and portal. Owners and admins set a singular and a plural in Company settings (default "equipment"); the staff screens, the agreement and contract PDFs and the customer review page say them (`.specs/features/item-vocabulary/`, AD-157 to AD-159, migration `20261109140000`). Verifier rounds 1 to 3 failed on test gaps that were closed; three rounds ended with two dialog wiring gaps the owner accepted (2026-11-09)
- [x] Synonyms as data (per pack and per org) and a trade context in the extraction prompt. Each type holds its own spellings (pack template and org copy); packs are registered with a trade phrase; `org_settings.trade_context` feeds the extraction prompt; `SYNONYMS` is gone (`.specs/features/synonyms-as-data/`, AD-160 to AD-162, migration `20261109154806`). Applied 2026-11-09 with the owner's go-ahead. Verifier round 1 and 2 failed on test gaps that were closed and on C2127's claim text, which the owner corrected; round 3 PASS (27 of 27 checks). No screen edits spellings or the trade context yet
- [x] Plumbing and electrical starter packs, reviewed by a practitioner. Drafted and built 2026-11-09 (`.specs/features/starter-packs/`, AD-163 to AD-165, migration `20261109163948`): 20 types each in the template behind a release gate (`seed_org_catalog` refuses a pack with no release time). Released 2026-11-09 (migration `20261109171002`). Reviewed by the owner, Felipe Viana, on 2026-11-09 from `private.pack_review_sheet`, with no corrections; the owner took the practitioner's role for now, so a review by a plumber and an electrician stays welcome and any change lands as its own migration
- [x] Trade-neutral product copy (`app/layout.tsx`, PRODUCT.md). The root layout description, the sign-in page and the Pipeline subtitle name no trade, and PRODUCT.md, DESIGN.md and CONTEXT.md lose the HVAC-only wording (`.specs/features/trade-neutral-copy/`, no migration). The sign-in `RooftopScene` drawing is unchanged. Verifier round 1 PASS (16 of 16, 5 faults killed), 2026-11-09

### Phase 5: SaaS billing & onboarding (M14)
- [x] Public `/pricing` page with plan and trade selection. Built 2026-11-09 (`.specs/features/pricing-page/`, AD-166, no migration): three draft plans in CAD, four trades, one start-trial button per plan; the choice goes through `makeStartTrial` to the `CheckoutStarter` port, whose only starter answers `not_configured` until the Stripe item. Verifier round 1 failed on a surviving mutant on the port, a Test policy gap and an overstated `303` row; round 2 PASS (36 of 36, 5 faults injected and killed). Linked from the public site since 2026-11-09 (trades moved to `/register`); the price points (decision 10) are still drafts
- [x] Public site as the front door (M21): `/` home, `/product`, `/demo`, `/trades`, `/about`, `/faq`, `/contact`, with Sign in as a link. Built 2026-11-09 (AD-167, no migration), with three home-page concepts under `/concepts/a|b|c` to choose from (the owner deletes two). Sample-data visuals only; `SITE.contactEmail` and `DEMO_VIDEO_URL` in `web/components/site/content.ts` are yours to confirm and fill
- [x] Trades chosen at `/register`, not on `/pricing`: `/pricing` is plans only and each plan links to `/register?plan=<key>`; `/register` takes the trades and the plan, then the same `makeStartTrial` hand-off. Built 2026-11-09 (AD-167)
- [x] Stripe Checkout (the 14-day trial it was built with was removed on 2026-11-13, see the items below), card collected up front, and the signed, idempotent webhook ledger (`.specs/features/billing-checkout/`, AD-168 to AD-171, migration `20261109190000`). Built 2026-11-09 against a fake `fetch` and rolled-back SQL; the live run in Stripe test mode and applying the migration wait for the owner. Go-live blockers: the Stripe webhook endpoint and its secret in Vault, and do not set `STRIPE_SECRET_KEY` in production until provisioning ships
- [x] Stripe Customer Portal, and the rule that cancels a subscription when payment fails after the trial (a Stripe dashboard setting the owner makes; the session already asks for a card up front and cancels a trial with none). The portal needs the Stripe customer id that provisioning stores on the org Portal half built 2026-11-10 (`.specs/features/billing-portal/`, AD-177, no migration): a Billing section on `/settings` opens Stripe's portal for the member's own org. Still open, and yours: save the Customer portal configuration in the Stripe dashboard (test, then live) and set the cancel-on-failed-payment rule; the live Stripe run waits for your test keys Replaced on 2026-11-10 by an in-app billing page at `/settings/billing` (`.specs/features/billing-page/`, AD-178, no migration): plan, status, next date, card and invoices read live from Stripe; update the card (Stripe's embedded field), cancel at period end and resume, all inside the product. The owner set the cancel-on-failed-payment rule in the Stripe dashboard. Go-live: in the Stripe Dashboard turn off every payment method except Cards (test and live) and set `STRIPE_PUBLISHABLE_KEY` in each environment
- [x] Workspace provisioning from the webhook: org, settings, seeded packs, the chosen trades stored on the org (`org_billing`), Stripe ids, owner invitation, and the owner's sign-in link (`.specs/features/workspace-provisioning/`, AD-173 to AD-175, migration `20261110100000`). Built 2026-11-10 on rolled-back SQL and fakes; migration applied by the owner on 2026-11-10, the live test-mode run waits for the owner. Vocabulary stays the default "equipment" (packs carry no word for it). Go-live blockers: the Auth SMTP sender below, and Stripe's own dashboard rules. Refusals (`email_in_use`, `invalid_metadata`) are only a code on the stored event for now: no alert, no refund flow
- [x] First-login setup screen, company profile and catalog review (`.specs/features/first-login-setup/`, AD-176, migration `20261110110000`). Built 2026-11-10 on rolled-back SQL and fakes; the migration was applied 2026-11-10 and the live browser pass was run 2026-11-10 (two defects found and fixed). An owner or admin of a freshly paid org lands on `/setup` once from Pipeline; Skip for now is allowed
- [x] Setup screen: logo upload (`.specs/features/tenant-logo/`, planned and built 2026-11-11, AD-180, migration `20261111100000`): a public `logos` bucket, upload, replace and remove on `/setup` and `/settings`, and the logo on the agreement and contract PDFs, the review page and the signing page. Migration applied by the owner 2026-11-11; the live checks C3338 and C3339 were run by the author (a Verifier cannot observe them). Ticked 2026-11-11 at the owner's instruction: Verifier round 3 failed only on C3333 (fixed afterwards, proven by a mutant) and on those two author-run checks. Not seen live: the contract PDF, `/review` and `/sign` pages and the broken-image hiding
- [x] Setup screen: the starter template preview (`.specs/features/setup-template-preview/`, planned and built 2026-11-13, no migration, no AD). `/setup` shows, between the profile and the catalog review, the system agreement drawn as the customer's PDF through the editor's preview route, and the system contract wording as text with the org's saved terms, each with a Customize in Templates link. Per-pack starter wording is still Phase 5.5 item 4. Verifier round 2 (scoped) failed only on C5513, the live pass at 375, 768 and 1440 px (the 44 px link and no-horizontal-scroll claims), which was not run because it needs the demo org's setup stamp nulled on the hosted project; 16 of 17 checks proven, 8 faults injected and killed over both rounds. Ticked 2026-11-13 at the owner's instruction with C5513 open
- [x] "Other" trade: Claude drafts a catalog from a description or an uploaded proposal, with a tenant review step (`.specs/features/other-trade-draft/`, planned and built 2026-11-12, AD-181, migration `20261112100000`, applied by the owner 2026-11-12). On `/setup`, an empty catalog offers the draft form: trade name, notes, an optional xlsx, csv, docx or pdf up to 4 MiB; the owner edits the draft in the browser and adds it in one transaction. Verifier round 3 PASS (31 of 31, 9 faults injected and killed; rounds 1 and 2 failed on a hosted-function collision and weak C4126, C4127 proofs). Ticked with open items: C4128 is the author's own live pass on a harness with fake actions; the real Claude call ran once on 2026-11-12 with the project key and a description only (7 types in about 11 s, months enum accepted; the PDF and document paths were not run live); the hosted migration history has no row for `add_catalog_draft` and version `20261112100000` is recorded as `add_catalog_types`; drafts are unmetered until plan limits ship
- [x] "Setting up your workspace" state while a paid org is pending (`.specs/features/workspace-pending-state/`, planned and built 2026-11-12, AD-182, AD-183, migration `20261112200000` applied by the owner 2026-11-12). `/register/success?session_id=` polls an anonymous read every 3 s for up to 60 s and shows setting up, ready, refused or taking longer; `NoWorkspace` says "Setting up" or "payment received, could not build" for a signed-in person whose checkout is unresolved or refused. A payment Stripe has not delivered yet shows only on the success page. Verifier round 3 PASS (25 of 25, 8 faults injected and killed; rounds 1 and 2 failed on a missing test of the page wiring and a Sign in assertion the site header satisfied, both closed)
- [x] Checkout refuses an email that already belongs to an org, with a clear message (`.specs/features/checkout-email-in-use/`, planned and built 2026-11-12, AD-184, migration `20261112210000` applied by the owner 2026-11-12). `/register` asks `public.email_has_workspace` before Stripe opens and shows "This email already has a workspace." with a Sign in link; a failed check blocks Checkout. The webhook refusal stays for a race. Verifier round 2 PASS (15 of 15, 6 faults injected and killed; round 1 failed on one rendered-copy assertion, closed). The owner accepted telling a visitor an email has an account before a rate limit exists (2026-11-12)
- [x] Change plan from the billing page: list Starter, Team and Business, switch with a confirming step, prorated, seats follow the sign-up rule, the app's record of the plan follows (`.specs/features/plan-change/`, planned 2026-11-10, built 2026-11-10, AD-179; the `set_org_plan` migration (`20261110190000`) was applied by the owner and the live Stripe sandbox run passed (author-run). Ticked 2026-11-10 at the owner's instruction: Verifier round 2 failed only on that author-run live check, which a Verifier cannot observe; the two small gaps it listed were fixed)
- [x] Plan limits by live agreements and an AI-import allowance (`.specs/features/plan-limits/`, planned and built 2026-11-12, AD-185, migration `20261112220000_plan_limits.sql`, written and proven in a rolled-back recipe, applied by the owner 2026-11-12). `create_agreement` refuses at the plan's live-agreement limit and extraction refuses its first chunk at the monthly allowance, with the refusal shown on the New agreement form, the site page, the start dialog and the extract control, and a Usage card on `/settings/billing`. Verifier round 3 PASS (31 of 31 checks, 44 faults injected and killed; rounds 1 and 2 failed on weak limit-equals-used assertions, a missing admin case and unproven wiring, all closed); the live browser pass was not run; the draft limits wait on decision 10. Seats beyond the included ones are billed through the Stripe quantity set at sign-up (register-seats), and enforcing the paid seat count at invite time is a later item
- [x] No free trial, and the owner's price points: $79, $149 and $299 a month with $19 extra seats (2026-11-13, no migration). Checkout sends no `trial_period_days`; pricing, register, FAQ and footer copy follow. Subscriptions already trialing still display correctly
- [x] Annual billing and "Get started" copy (2026-11-22, no migration): the Monthly/Annual switch on `/pricing` works, carries into `/register` and bills yearly at 20% off in Stripe Checkout; "free trial" and "no credit card" copy removed from the public pages.
- [x] One workspace per company name and per person (2026-11-13, migrations `20261113110000` and `20261113120000`, applied): `/register` refuses a company name or an email (ignoring a `+tag`) that already has a workspace, before Checkout; provisioning refuses a duplicate name as a backstop
- [x] Frozen workspace when the subscription ends, and renewal (2026-11-13, migration `20261113130000`, applied): `org_billing.status` follows Stripe's subscription events; a canceled, unpaid or expired org signs in read-only with a banner (the member holds the viewer's role), and an owner or admin renews from `/settings/billing` through a Checkout for the same customer, which thaws the org. Proven on rolled-back SQL and fakes. Not built: database-level enforcement of the read-only state (the app layer enforces it today); the live Stripe renewal run
- [x] Sending an agreement emails the site contact and asks for the email when none is on file; the customer link is no longer shown (2026-11-13, migration `20261113120000`). The earlier "no email" was n8n skipping with `no_recipient` because the contact had no email, not an n8n fault. "Get a new link" is no longer offered
- [x] AI-import token logging (2026-11-13, `20261113140000_ai_import_tokens.sql`, migration applied by the owner 2026-11-15): each import job stores the input and output tokens of its Claude calls (`import_jobs.input_tokens`, `output_tokens`, added by `record_extraction_chunk`), `org_usage` returns the month's totals, and the owner's Usage card on `/settings/billing` shows imports used, imports left and the AI reading used this month in tokens. Tokens are shown, never limited: the allowance stays a count of imports. Built and tested (5,190 tests pass); the migration is now applied, so the code can deploy. Not covered: a call that failed or hit the output limit has no recorded rows, so its tokens are not counted; no per-company token report for you yet (a SQL query over `import_jobs` does it)
- [x] Database-level freeze (`.specs/features/db-freeze/`, planned and built 2026-11-15, AD-189, migration `20261115100000_db_freeze.sql`, written and proven in a rolled-back recipe, not yet applied to the hosted project): `private.has_org_role` answers false for a frozen org, so every write policy, write function and storage write is refused for members; five reads (billing row, pending invitations, invitation list, usage, logo) keep working so a frozen owner can reach Billing and renew. Customer review and signing links stay open

### Phase 5.5: Document templates (M19)
- [x] Template and template-version tables; agreements and contracts record the template version used. Contract half 2026-11-12 (`.specs/features/contract-templates/`, AD-186). Agreement half 2026-11-12 (`.specs/features/agreement-templates/`, AD-187, migration `20261112240000_agreement_templates.sql` applied by the owner): `agreement_versions.template_version_id` (set by Use template, filled with the system version at send, copied by a revise, frozen once sent), several agreement templates per org with archive, `save_agreement_template` and `archive_agreement_template`, intro, closing text, shown sections and preset service lines, drawn by the agreement PDF and the review page, and a Templates screen (list, preview, editor, duplicate, archive, Use template; also lands the editor of item 3 without its live PDF preview). Verifier round 2 PASS, 54 of 54 checks at the `ui` profile, 14 faults injected and killed over both rounds. Not built: a per-asset plus base fee pricing model; the live browser pass is pending
- [x] Block model, merge-variable whitelist and validation; blocks replace `clauses: string[]` in the document models (`.specs/features/contract-templates/`, built 2026-11-12, AD-186: `domain/contract/template.ts`, `ContractDocument.body` replaces `clauses`, the contract PDF draws it; Verifier round 2 PASS, 26 of 26 checks, 27 faults injected and killed over both rounds; the agreement document has no clauses today, so nothing else to replace; the system wording is unchanged word for word)
- [x] Block editor with live PDF preview, plus clone. **Built 2026-11-12 to 2026-11-13** (`.specs/features/agreement-templates/`, `template-flow/`, `block-editor/`, Verifier PASS on each): the Templates screen, a block editor for agreement templates and a Contract wording editor, each with the live PDF beside it (`POST /templates/preview`, `POST /templates/contract/preview`), Duplicate, Archive, Customize, and Use template opening the New agreement dialog. Schema 2 bodies: headings, paragraphs and clauses with indent and page breaks, movable and hideable sections with options, page header and footer options, a signatures section, sixteen merge variables. The owner's real Enviroware proposal and contract are created as templates in the demo workspace. Not built, deliberately: a per-page header note (the proposal's "(Address) Maintenance" line), italic text, click-on-the-page editing. Task-library wording (Boiler Major and Minor lists, the SUBCONTRACTOR flag) is catalogue data, not template data.
- [x] Simpler template and contract editors (2026-11-13): layout rows fold to one line and open one at a time, rarely used options sit under "More options", preset lines and document options fold the same way. The data model and validation are unchanged
- [x] Templates editor v2 (2026-11-16, `.specs/features/template-editor-v2/`, no migration): one page-style editor for agreement templates and the contract wording, with an Add Element dock with drag and drop, click-to-edit blocks, Preview PDF on request and a simpler Templates list. Verifier not yet run; the live pass was author-run at 375, 768 and 1440 px
- [x] Word-style page editor for agreement templates and the contract wording, with a preview page (2026-11-23, see Phase 0.6 and `docs/prd/word-style-template-editor.md`)
- [ ] Starter agreement and contract templates in each pack, province-aware. No lawyer review: tenants customize and check with their own lawyer (decision 14, amended 2026-11-16)
- [x] Upload an existing contract and let Claude split it into blocks and variables (2026-11-16, `.specs/features/contract-import/`, AD-191, no migration). On `/templates/contract` an owner or admin attaches a docx or pdf (up to 4 MiB); Claude returns heading, paragraph and clause blocks with only the eight identity variables (never `terms.*` or the province, so the document's own figures stay literal); the rows load unsaved into the editor and the existing save writes the next version. Live run 2026-11-16 with the real Claude call on a docx. Verifier round 1 FAIL on C5825 only (not run then); gaps it found were fixed. Not covered: saving an imported wording live, a pdf live, metering against the AI-import allowance

### Phase 5.6: Reporting (M20)
- [x] Report functions and views (`security invoker`), with the event-date rules above (`.specs/features/reporting/`, AD-190, migration `20261115110000_reports.sql` applied by the owner 2026-11-15; seven `report_*` functions; Verifier round 4 PASS, all 29 checks, the live pass author-run on 2026-11-16)
- [x] Reports page: headline row, funnel, aging, loss reasons, renewals, revenue breakdown (`/reports`, losses grouped by outcome; revenue as of today)
- [x] CSV export and empty states (`/reports/export`, six reports; one empty state for a new org)
- [x] Role access: money for owner and admin, operational for estimators (enforced in the database; a viewer is redirected from the page and refused 403 on the export)

### Phase 5.9: Launch, owner actions
Things only the owner can do. Each one is drawn from an open item above.
- [x] Set the Supabase Auth SMTP sender to the verified Resend domain (decision 11; launch blocker)
- [x] Apply migration `20261116120000_p0_launch_fixes.sql` to the hosted project, then run the live Scope, Send and Settings checks (code and tests done, `.specs/features/p0-launch-fixes/`)
- [x] Claims review of the public site (2026-11-23): unverifiable claims removed, one plan catalog, banned-phrase test, database region stated on /security (`ca-central-1`)
- [x] Live-review fixes (2026-11-24): shared public header and footer, pricing cards with the dark middle plan, past-start-date notice, import re-import repeats and remembered type choices, starter templates created, favicon from the logo.
- [ ] Confirm the Railway web service's region and add it to `HOSTING_APP` in `web/components/site/content.ts`
- [ ] Lawyer to draft limitation of liability, governing law (BC) and e-signature wording for /terms (placeholder section is live); then review /terms, /privacy and /security
- [ ] Sender identity: product domain, SPF, DKIM, DMARC, sender name "Service Pacts"; then change the contact address
- [ ] DocuSeal production plan; then verify the embedded form, the date format and a full signing
- [x] Apply migrations `20261117100000`, `20261117300000` and `20261117400000` to the hosted project (import duplicate detection, shared type aliases) (applied by the owner 2026-12-14)
- [ ] Starter templates (commercial HVAC quarterly, boiler annual, backflow annual); hide empty "Agreement" templates
- [ ] Stripe test-card run (sign-up, upgrade, downgrade, cancel, failed card) and a renewal run
- [x] Apply migration `20261115100000_db_freeze.sql` to the hosted project, then run the freeze check live
- [x] ~~Find a lawyer to review the starter agreement and contract wording per province~~ Dropped 2026-11-16 by the owner: each tenant customizes its wording and checks it with its own lawyer (decision 14). No longer a launch blocker
- [ ] Find one or two plumbing or electrical pilot contractors, and revisit the price points with them (decision 2)
- [ ] Stripe go-live settings: webhook endpoint and its secret in Vault, only Cards enabled (test and live), `STRIPE_PUBLISHABLE_KEY` in each environment, `STRIPE_SECRET_KEY` set in production only once provisioning is confirmed
- [ ] Live runs: a renewal of a canceled test subscription, and an agreement sent by email on production
- [ ] Record the demo video and set `DEMO_VIDEO_URL`; confirm `SITE.contactEmail` in `web/components/site/content.ts` Video set 2026-12-14: `docs/demo.mp4` served as `/demo/walkthrough.mp4` (poster `walkthrough-poster.jpg`), shown on the design A demo preview; `SITE.contactEmail` still to confirm.
- [x] Choose one home-page concept and delete the other two under `/concepts/a|b|c` Superseded 2026-12-14: site design A is the home page and `/concepts/a|b|c` are deleted.
- [x] Rename Technical reports to Field Reports in every visible label, and add the voice assistant to the public pages (2026-12-14)
- [x] Platform menu in the public header (with Field reports as the add-on module) and the `/platform` overview page, after BuildOps (2026-12-14)
- [x] Field Reports concept chosen (C, particle halo, 2026-12-14): the halo is in the live assistant and follows the microphone; the list has month totals, date range, pages, Export CSV and bulk PDFs as a zip; concept pages removed
- [x] Choose one of the three full-page site designs at `/concepts/site/a|b|c` (built 2026-12-14 from a study of BuildOps and ServiceTitan), build it into `/`, and delete `web/app/concepts/site/` Owner chose A (2026-12-14); every public page is built in design A as a preview at `/concepts/site/a/<page>` (platform, product, field-reports, trades, demo, pricing, about, faq, developers, contact, terms, privacy, security), waiting for the owner's look before it replaces the live pages. Built into the live site 2026-12-14.
- [ ] Decide on a refund or alert for a paid checkout the webhook refuses, and whether a "Resend email" control comes back
- [ ] Optional: a plumber and an electrician review their starter packs (released 2026-11-09 on the owner's own review)

From the live QA report (2026-11-16). Each one needs the owner: an account, DNS, money, a lawyer, a real device or a production change.
- [x] Apply migration `20261116140000_import_duplicates_skipped.sql` (applied by the owner 2026-11-16; the recipe `import_duplicates` now tests the hosted objects)
- [x] Apply migration `20261116150000_agreement_template_switch.sql` (applied by the owner 2026-11-16; the recipe `agreement_template_switch` tests the hosted objects). Still to do, the live check: open a draft, see its template name, switch it, and watch the PDF preview redraw (`.specs/features/agreement-template-switch/`, C7113)
- [x] Apply migrations `20261122100000_template_design.sql` then `20261123100000_rich_templates.sql` to the hosted project (applied by the owner 2026-11-23; `npm run test:db rich_templates template_design` passes)
- [ ] Live checks of the Word-style editor (needs a sign-in): save a designed template, upload a photo, preview it on a real agreement, send an agreement made from it
- [ ] Migration history hygiene: recent migrations (for example `20261116140000` and `20261116150000`) were applied in the SQL editor, so the hosted `supabase_migrations.schema_migrations` table has no row for them while the objects exist; record them (or repair the history) before the next `supabase db push`
- [ ] Re-test the AI import with the same messy file (Excel, CSV, Word, PDF) after the matching change; the target is 17 or more of 24 real items auto-typed with none wrong. Note the matcher now types by words, so "Boiler feed pump" would read as "Boiler" if there is no feed-pump type: review the typed rows once
- [ ] Sign on a real iPhone (Safari), real Chrome and an Android phone from the emailed link; confirm the embedded form shows, no second URL is needed and there is no sandbox banner. The page now also shows an "Open signing page" fallback link (code done)
- [ ] Email: choose a product domain, then set SPF, DKIM and DMARC for it and switch the Resend sender from `agreements@felipeviana.com`; test delivery to Gmail, Outlook and Yahoo (inbox, not spam). `SITE` now lists `hello@`, `support@` and `sales@servicepacts.com` (2026-11-24); the domain is verified in Resend and `EMAIL_FROM` is `agreements@servicepacts.com` (2026-11-24); still to do: Supabase Auth's SMTP sender and a Gmail/Outlook/Yahoo inbox test
- [ ] DocuSeal: decide between a white-label plan (check the cost) and keeping the provider's name on the signing page and audit log (the site copy now says the signing page shows the provider's name); set the account's date and locale so the signing flow shows a Canadian date format; confirm the contractor countersign link cannot be used by anyone who is not the contractor
- [ ] Decide whether the customer email should carry the PDF as an attachment (the site wording now says the PDF is on the review page); if yes it is a new build item
- [ ] Check the Billing page for a subscribed workspace: it lives at Settings, Billing and is listed only for an org with a subscription, so the demo org does not show it. Confirm it shows imports left, live agreements against the limit and invoices
- [ ] Delete the test data in the production workspace: the ZZ TEST customer, site, 18 assets, imports and AG-1002 (the agreements are never deleted by the app, so this is a database cleanup you approve)
- [ ] Test the renewal flow on a staging copy with a backdated term (the first real term starts in 2027)
- [ ] Look into the two early logouts: check the Supabase session and JWT expiry settings, and whether a redeploy invalidates sessions
- [x] Content-Security-Policy set in code (2026-11-24, static policy in `web/next.config.ts` with Stripe, DocuSeal, Supabase, Supademo and Google Fonts allowed; no nonce, so `'unsafe-inline'` stays for scripts). Still to do: open the signing page, a Checkout card form and /demo in a real browser and read the console for blocked requests, and check what the host (Railway) adds
- [x] Rate limits on sign-in, sign-up, email confirmation and the secret-link pages (2026-11-24, in `web/proxy.ts`, per client address and per server process; the Kubernetes ingress adds a cluster-wide limit)
- [x] Dockerfile, health probe and Kubernetes manifests with a load balancer (2026-11-24, `web/Dockerfile`, `deploy/`). Not yet built or applied: no Docker or kubectl on the dev machine. Railway stays the live host until a cluster exists
- [ ] Choose starter templates: the first-use template is empty. Pick two or three (for example commercial HVAC quarterly, boiler annual, backflow annual) and their lines, then it is a build item

Code items from the same report that are not built yet (no owner action needed, they need a plan each):
- [ ] Offer to add another trade pack when an import row looks like another trade's equipment (water heater, sump pump, grease interceptor)
- [ ] Let the model propose a type with a confidence and show suggestions as the default in the review dropdown
- [ ] A Reply-To setting so replies reach the contractor
- [x] A real 404 for unknown URLs (today a signed-out visitor is sent to the login page) (2026-12-14: unknown addresses get the public 404 with status 404; only the signed-in sections send a signed-out visitor to sign-in)
- [ ] Record the signer's IP and email on the signed PDF itself (the audit log already has them)

### Phase 5.7: AI assistant, site agent and MCP (plan of 2026-11-27)
One secure backend, three doors: the in-app assistant, the public site agent and the MCP endpoint. Built on Next.js and the existing ports, not Supabase Edge Functions (decided 2026-11-27); the tool layer runs as the member, so RLS still decides.
- [x] Shared tool layer: catalogue and strict argument checks ([domain/ai-tools](web/domain/ai-tools/index.ts)), one dispatcher ([run-ai-tool.ts](web/application/use-cases/run-ai-tool.ts)): 8 reads, 2 draft writes, role check, audit row per call (2026-11-27)
- [x] MCP endpoint `POST /api/mcp` with the protected-resource document and the consent page `/oauth/consent` (2026-11-27). Tested with fakes and by 401 checks; not yet run with a live OAuth sign-in
- [ ] Owner: (migration `20261127100000_ai_tool_calls.sql` applied by the owner) switch on Authentication > OAuth Server in the Supabase dashboard (dynamic client registration on, authorization path `/oauth/consent`), then connect one MCP client end to end
- [x] Public site agent: floating launcher with Home, Messages and Help tabs on the public pages, answers only from the site's own text, per-address limits (2026-11-27). The model call was not verified live: the local `ANTHROPIC_API_KEY` is rejected
- [x] In-app Ask AI restyled as a docked side panel with suggested questions, Stop, New chat and a chat kept in the tab (2026-11-27)
- [x] Move the in-app assistant onto the shared tool layer (tool-use loop): it creates customers, sites, equipment and drafts itself and takes an attached list (2026-11-27)
- [ ] Saved conversations per member and usage metering in the database
- [ ] Approval flow (one-time, expiring, payload-bound) before any MCP write that is customer-visible: send, cancel, reprice
- [ ] Lead capture in the site agent with consent, once the owner chooses where leads go
- [x] Plan access for MCP and the API: Starter none, Team read, Business read plus draft writes, per-plan rate limits (2026-11-27)
- [x] REST API `/api/v1` over the shared tool layer, OpenAPI document and the public `/developers` page (2026-11-27)
- [ ] Owner: apply migration `20261127110000_api_access.sql` (plan gating reads `org_plan()`)
- [x] Private Swagger API reference `/api-docs` gated by plan and role, sidebar link, public OpenAPI document removed (2026-11-27)
- [x] Ask AI panel layout fix and blue controls (2026-11-27)
- [x] Ask AI monthly allowance scaled by plan, 100/300/1,000 per company (2026-11-27)
- [ ] Owner: apply migration `20261127120000_assistant_month_usage.sql`
- [x] API & MCP portal as a separate site (`api-portal/`): overview, API reference, MCP connection guide and activity log, gated by plan and role, sharing the app's sign-in (2026-11-27)
- [ ] Owner: apply migration `20261127130000_ai_tool_calls_managers.sql` (the activity log shows the company's calls to owners and admins)
- [x] Portal deployed: Railway service `api-portal` from `api-portal/Dockerfile`, `developers.servicepacts.com`, `API_PORTAL_URL` on web and `AUTH_COOKIE_DOMAIN=.servicepacts.com` on both (2026-11-27)
- [x] Sign-in email templates redesigned in `supabase/templates/` (2026-11-27)
- [ ] Owner: paste the Magic link and Confirm sign up templates (and subjects) into the Supabase dashboard, check the Site URL, test on a phone
- [ ] Pass the company name and inviter into the invitation email so it can say who invited the person
- [x] Equipment types made by AI and no review stop when an agreement is made from a list; MCP and API tools to create a customer, a site and equipment (2026-11-27)
- [ ] Owner: apply migration `20261127140000_add_equipment_type.sql`, reconnect the AI client so it sees the new tools, and check the upload on a real list with a working Anthropic key
- [ ] Check Ask AI end to end with a working Anthropic key: a real list, a new customer, a new site, the draft and its lines
- [ ] Long-lived API keys (needs a signing-secret decision) and webhooks (signed, retried, per-plan)
- [ ] Show the AI and API access in the pricing cards and the site agent's knowledge once the plan prices are confirmed
- [ ] Prompt-injection and cross-org test pass against a staging project with two orgs

### Phase 5.8: Technical reports module (plan of 2026-12-12, [.specs/features/technical-reports/plan.md](.specs/features/technical-reports/plan.md))
A service report a technician writes on a phone, signed on site or confirmed from a link, exported anywhere. A module sold by contact sales, not a plan tier; not tied to a visit; links to contracts are optional. Design: [docs/service_pacts_technical_reports/](docs/service_pacts_technical_reports/).
- [x] Design: seven mockups following DESIGN.md, checked at 375, 768 and 1440 px (2026-12-12)
- [x] Slice 1, domain rules: states, validation, checklist from the sold scope, permissions, export schema 1, CSV formula guard ([domain/technical-reports](web/domain/technical-reports/index.ts), 31 tests)
- [x] Slice 2, database: `org_modules`, report tables, RLS, immutability triggers, audit events, `send_report`, `create_report_version` ([migration](supabase/migrations/20261212100000_technical_reports.sql), recipe `technical_reports`). Written and proven on a scratch Postgres 16 (the recipe passes; four deliberate breaks are caught). Applied by the owner to the hosted project 2026-12-12
- [x] Slice 3: technician role and fail-closed read isolation (redefined `is_org_member`; recipe `technician_role` fails if a technician can read any table outside the allowlist), price-free prefill functions ([migration](supabase/migrations/20261212110000_technician_role.sql)). Applied by the owner 2026-12-12; the recipe was run on a scratch database only
- [ ] Slice 4: private storage for photos, signatures and PDFs; GPS metadata removed. Database half written 2026-12-12 (migration 20261212150000: private bucket, key and 20-photo rules, retention and redaction), proved on the scratch DB, **owner to apply**; upload screens built 2026-12-12 (editor photo strip, browser JPEG re-encode, sent-report gallery; not run against real Storage or a browser); signature image not built; stored PDF built 2026-12-12 (migration 20261212160000, owner to apply)
- [ ] Slice 5: database save function applied by the owner 2026-12-12 ([migration](supabase/migrations/20261212120000_technical_reports_save.sql), recipe `technical_report_save`); built so far: list, new and edit draft, read-only detail, module-off state, nav link and a technician-only menu. Send and new version built 2026-12-12 (send panel with on-site, link or no confirmation; correction button; unit ids kept across saves). Contract picker and prefill built 2026-12-12 (search accepted contracts, fills client, site, units and the checklist due in the work month, no prices). Five-step phone flow built 2026-12-13 (Job, Units, Work, Checks and photos, Review; step logic in `_components/steps.ts`; component test `report-editor.test.tsx`). Tidy allowance of 30 a day per member built 2026-12-13 (migration `20261213100000`, not applied yet). Report webhook built 2026-12-13 (migration `20261213110000`, W9 export, settings page; not applied or live yet). Field Reports module switcher in the workspace card built 2026-12-13. Not built: the live Playwright pass (needs a signed-in session). Live field assistant (voice conversation that fills a draft, PRD Specs 01 to 03) built 2026-12-13; camera view, nameplate reading and the hands-full screen built 2026-12-14 ; photos kept during a session and added after saving built 2026-12-14 ; daily time (migration 20261214100000, applied 2026-12-14), wake phrase and resume built 2026-12-14 (the module switcher already covers Office / In the field)
- [ ] Slice 6: PDF, email, public confirm page with an expiring link. Built 2026-12-12: the link table and view and confirm functions ([migration](supabase/migrations/20261212130000_report_confirm.sql), recipe `report_confirm`, three deliberate breaks caught), the email through `sendEmail` with a one-time link good for 14 days, resend, and the public page `/report-confirm/<token>`. Not built: the PDF (and attaching it). Migration applied by the owner 2026-12-12 (checked: table, three functions, no anon or authenticated grant on the links table); the live email needs `RESEND_API_KEY` and `EMAIL_FROM`. The PDF itself was built 2026-12-12 (see Slice 4); attaching it to the confirmation email is not done
- [ ] Slice 7: JSON and CSV export, API and MCP read tools, webhook. Built 2026-12-12: the owner and admin download JSON (schema 1) and CSV of a sent report from its page, each export written to the audit trail ([migration](supabase/migrations/20261212140000_report_export_log.sql), recipe `report_export`). Migration applied by the owner 2026-12-12 (checked). API and MCP read tools built 2026-12-12 (`search_technical_reports`, `get_technical_report`, and the two REST routes). Not built: webhook
- [x] Slice 8: public product page with Contact sales and no price. Built 2026-12-12 at `/modules/technical-reports` (not `/technical-reports`, which is the signed-in list): the page, a header and footer link, the sitemap, and a mailto to the sales address. It names only what is built (no AI, photos, PDF, offline or webhook). Live browser pass still to do
- [ ] Slice 9: AI drafting from dictation, checklist suggestions, nameplate reading (needs the speech-to-text decision). Built 2026-12-12: dictation (Dictate button, AssemblyAI, audio not stored; not run live, needs ASSEMBLYAI_API_KEY); a text-only Tidy my words suggestion for the description (proposal only, numbers must be unchanged, the technician accepts). Not built: dictation, checklist suggestions, nameplate reading, a per-member limit
- [x] Slice 10: offline drafts on the phone. Built 2026-12-12: the editor keeps unsent edits in the browser ([lib/offline-draft.ts](web/lib/offline-draft.ts)), offers Keep my changes / Discard (or Use the saved version when the report changed since), uploads on its own when the connection returns, and clears every copy on sign-out. Sending still needs signal. Not yet run in a signed-in browser; photos are not queued (slice 4 not built)
- [x] Field Reports screens (2026-12-14): top bar follows the module (New report, report search), New report asks hands free / talk and show / type it, filters apply at once with chips, webhook page with status, example message and signature check, assistant keeps the technician's words when the AI fails
- [x] Installable app for technicians (PWA, 2026-12-14): manifest, home-screen icons, shortcuts, offline page, Install banner
- [x] Offline Pacts (SP-8, 2026-12-17): with no signal, an offline interview records answers and photos on the phone and fills in the draft when signal returns; the worker keeps only that public page and the build files
- [x] Field Reports feels like an app on phones and tablets (SP-10, 2026-12-17): tab bar, app top bar, sheets, safe areas, day-grouped cards, pinned editor actions, slide transitions
- [x] Field Reports write-up and delivery (SP-11 to SP-15, 2026-12-17): the conversation writes Summary, Description of work and Recommended work; needs-work checks say what work is needed; Job Report PDF after the owner's templates with preview; send by typing the email, PDF attached, no confirmation link; Pacts reads nameplates and takes photos by itself
- [x] Field Reports finish and archive (SP-16 to SP-20, 2026-12-17): technicians finish, the office emails; checklist internal; no signing; Pacts photographs nameplates and units by itself; swipe to delete drafts or archive finished reports (archive migration to apply)
- [x] Discard a report from the live Pacts session (SP-29, 2026-12-22): the ⋯ menu asks once, ends the session, deletes the saved draft and clears the conversation and its photos from the phone
- [ ] Open signed-in app pages with no signal (cache signed-in pages, cleared on sign-out) and push notifications: separate decisions
- [ ] Native app with true offline conversation (on-device speech and AI), with the glasses companion (SP-6)
- [ ] Owner decisions: speech-to-text vendor, image handling for GPS removal, retention and deletion (PIPEDA, LGPD), whether estimators and viewers see reports, technician seat price

### Phase 6: Post-contract operations (M16)
No visit scheduling and no per-visit invoicing (decision 23). Nothing here is started or planned in detail; each item waits for a pilot customer who needs it.
- [ ] Annual CPI adjustment on the contract anniversary, capped by the contract (n8n W6)
- [ ] Renewals and cancellations beyond the auto-renew rule: cancel a live contract with the notice days applied
- [ ] Mid-term amendments: change scope or price on a live contract, signed by both parties
- [ ] Weekly cadence kind for trades that work weekly (janitorial, landscaping, pest control), beyond the 12-month grid
- [ ] Quebec: its own e-signature framework and language rules, with counsel (decision 3)
- [ ] Fire and elevator starter packs, once a practitioner reviews them (decision 5)



## Decisions

The 22 questions raised on 2026-11-06 were delegated to Claude to answer from research and the code, and the user accepted the recommendations the same day ("go with your recommended"). Change any row and the phases above follow. Items marked **needs you** cannot be settled by research and are still open.

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Boundary | Recurring service on a list of things, a checklist and a cadence. Construction and one-off contracts are a non-goal | Every strength of the product (import, "Service included", cadence, renewal) assumes it. PRODUCT principle 4 |
| 2 | Pilot trade | **Needs you.** Find one or two plumbing or electrical contractors before Phase 5 launches | Research cannot replace a real customer. Their lists and wording shape packs, templates and cadence |
| 3 | Geography | Canada outside Quebec at launch. Quebec later | Every province and territory except Quebec has e-signature law based on the UECA; Quebec has its own framework (and French-language rules to confirm with counsel) |
| 4 | Vocabulary | One per-org label for the serviced item | Cheap, covers every trade in scope; per-trade wording is a rewrite for little gain |
| 5 | Starter packs | Claude drafts, a practitioner reviews. Ship HVAC (exists), plumbing, electrical. Fire and elevators wait for a reviewer | Safety-critical checklists must not ship unreviewed. **Needs you** for the reviewer |
| 6 | Several trades per tenant | Yes, multi-select at signup | Types are per-org rows, so it costs nothing and fits mixed contractors |
| 7 | "Other" trade | Both routes. "Upload your proposal" first, "describe your trade" second | A catalog read from a real document is less likely to invent tasks than one drafted from a sentence |
| 8 | Trial | **Reversed 2026-11-13 by the owner:** no free trial; the card is charged at Checkout. (Was: 14-day trial with the card collected up front, cancel if payment fails at the end.) A subscription that ends freezes the workspace until it renews | Card-required trials convert about 5x better than no-card ones (ChartMogul bands: 25-35% against 4-6%), at the cost of fewer trial starts. Third-party reports say Jobber and Housecall Pro both use 14 days (unchecked against their own pages). Stripe Checkout does this by default (`trial_period_days`) |
| 9 | Returning email | Refuse with a clear message | There is no org switcher; attaching a plan to an existing org is a separate feature |
| 10 | Plan limits | Limit by live agreements and an AI-import allowance. Charge a flat monthly fee per seat beyond the seats each plan includes (amended 2026-11-09: 2, 5 and 10 included, $15 an extra seat, all draft; set by the owner on 2026-11-13 to $79, $149 and $299 with $19 an extra seat, and no free trial: a card is charged at checkout). Limits confirmed as enforced on 2026-11-12 (15/60/200 live agreements, 10/40/120 AI imports). The dollar price points are settled | Field-service tools charge per user add-on; flat seats is a simple edge for a small office. Imports have a real Claude cost; each completed signature costs about $0.20 plus a DocuSeal Pro seat. Numbers: size with the `ai-pricing` skill |
| 11 | SMTP sender | Move Supabase Auth's sender to the verified Resend domain before launch | Otherwise invitations reach only the account owner. Launch blocker |
| 12 | Template editor | **Amended 2026-11-23 by the owner:** a Word-style page editor (TipTap, stored as schema 3 JSON and drawn by our own PDF renderer), with live sections, fields, pictures and a preview page. (Was: block editor with variables, live PDF preview) | Contractors design their documents in Word and want the same freedom; drawing the JSON ourselves keeps the output predictable and needs no DOCX-to-PDF step |
| 13 | Templates per org | **Amended 2026-11-12 by the owner:** an org keeps several agreement templates (a Templates screen with a card list, preview, Use template, Duplicate and Archive); the system template stays the default for an agreement started without one. Contracts keep one template per org | The owner supplied a Templates screen showing several reusable presets; the original rationale (a picker on every new agreement is friction) is met because Use template is opt-in |
| 14 | Starter contract wording | **Amended 2026-11-16 by the owner:** Claude drafts the starter wording; no product-side lawyer review. The tenant owns their wording, customizes it and checks it with their own lawyer, and the editor says so. (Was: a lawyer reviews per province, a launch blocker) | Each client tailors its proposal and contract, so validity under its province is theirs to confirm |
| 15 | Upload an existing contract | After the editor ships | It depends on the block model |
| 16 | DocuSeal | API only. Do not use the Pro template builder | Templates live in our database for the audit trail. The API still needs one Pro seat ($20/month) for its keys |
| 17 | Money reports | Owner and admin see money; estimators see operational reports; viewers none | Least privilege; revenue figures are sensitive |
| 18 | Per-estimator performance | Not in v1 | Events hold a role, not a person, and ranking staff is a product call |
| 19 | v1 report list | As written in Reporting | Every number comes from data that exists |
| 20 | Reporting as a plan tier | No. Plans limit volume and include seats (amended 2026-11-09); features, templates and reports are the same on every plan | One pricing axis is easier to explain and build |
| 21 | Build order | Finish Phase 4, then 4.5, 5, 5.5, then reporting (5.6) | Nobody can be sold a contract that cannot complete (the DocuSeal webhook, signed PDF and audit log are still open). Templates decide whether a contractor adopts the product; reports need real tenant data to say anything |
| 22 | Planning | One feature at a time, starting with the type editor and `seed_org_catalog(pack)` | The `tlc-spec-lean` workflow in this repo is built for it |
| 23 | Scheduling | The product does not schedule visits or track who performs them, so Phase 6 has no visit schedule or per-visit invoicing. Visit months on the agreement grid stay: they are cadence, not scheduling (added 2026-11-15 by the owner) | Same line as the dispatch and GPS non-goal; the product feeds a field-service suite rather than replacing one |
| 24 | Standards and design source (2026-11-21, owner) | The Cursor rules apply to all existing and new pages (migration is Phase 0.6). `docs/DESIGN.md` (Field Protocol) is the design source of truth. The owner's mockups in `docs/service_pacts_*/` keep a dark navy sidebar with a light canvas, so the navy shell stays (amended 2026-11-22). UI work uses `/frontend-design` and `/shadcn` instead of `/impeccable` | One page structure, one UI kit and one visual system are cheaper to maintain than two. Unit tests stay on Vitest and the ports-and-adapters layers stay (AGENTS.md) |

**Needs you:** see Phase 5.9. Plan prices were set on 2026-11-13.

## Research sources
- n8n license FAQ (backend-only use is allowed; Cloud has separate terms): https://docs.n8n.io/n8n-community-license/community-license/license-faq
- DocuSeal signing API and pricing: https://www.docuseal.com/signing-api, https://www.docuseal.com/on-premises
- Documenso webhooks and embedding (the alternative): https://docs.documenso.com/developers/webhooks, https://docs.documenso.com/developers/embedding
- Multi-tenant RLS pattern: https://makerkit.dev/blog/tutorials/multi-tenant-saas-architecture
- Claude structured outputs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Document parsing options: https://www.file2markdown.ai/blog/docling-vs-llamaparse
- BC Electronic Transactions Act and e-signatures: https://www.cwilson.com/electronic-documents-and-the-enforceability-of-electronic-signatures/
- Service agreement features (ServiceTitan): https://help.servicetitan.com/how-to/create-a-service-agreement-step-4-scope-of-work
- PDF generation options: https://www.pkgpulse.com/guides/react-pdf-vs-react-pdf-renderer-vs-jspdf-pdf-in-react-2026
- DocuSeal API reference (templates from PDF, DOCX and HTML; text tags), pricing and the embedded builder (Pro): https://www.docuseal.com/docs/api, https://www.docuseal.com/pricing, https://www.docuseal.com/docs/embedded/builder
- Free trial conversion, card required against not (ChartMogul): https://chartmogul.com/reports/saas-conversion-report/
- Stripe Checkout free trials (`trial_period_days`, `payment_method_collection`): https://docs.stripe.com/payments/checkout/free-trials
- Field-service pricing anchors (third-party reports that disagree; check Jobber and Housecall Pro directly before using): https://www.costbench.com/compare/housecall-pro-vs-jobber/
- Product overview pricing anchors (third-party, checked 2026-11-06; vendors' own pages not read): Jobber https://pricingsaas.com/companies/jobber, Housecall Pro https://projul.com/blog/housecall-pro-pricing-analysis-2026, ServiceTitan https://projul.com/blog/servicetitan-pricing-analysis-2026
- DocuSeal API cost (Pro seat plus $0.20 a document): https://www.docuseal.com/pricing
- Stripe Canada card fees (aggregators; confirm on stripe.com/en-ca/pricing): https://www.venn.ca/resources/how-to-save-on-your-stripe-payments-for-canadian-businesses
- Canadian e-signature law, UECA and the Quebec exception (vendor guides; confirm with counsel): https://www.blueink.com/electronic-signature-law/canada, https://juro.com/esignature-legality/canada
