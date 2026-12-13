# PRD — Technical Reports module

> Type: Feature PRD · Date: 2026-12-12
> **Status:** Awaiting implementation
>
> <!-- Possible values: "Awaiting implementation" | "Implemented". Update to "Implemented" when all specifications are complete. -->
>
> **Build progress at the date above (not part of the status):** Specs 01 to 12, 16 and 21 are built in code. Gaps inside them: the signed-in screens have not been run in a browser (only the public page has), the five-step editor is built but not run in a browser, and the confirmation email needs a live send test. Spec 13 (webhook) is built but not applied or run live. Not built: 14 (stored PDF), 15 (photos and signature), 17 (dictation), 18 (checklist suggestions and nameplate reading), 19 (offline drafts) and 20 (retention and deletion). The build record lives in `ROADMAP.md` (Phase 5.8) and `CONTEXT.md`.

## 1. Overview

Technical Reports is a module of Service Pacts. A technician writes a service report on a phone right after a job: who the client is, which units were worked on, a checklist of what was checked, what was found and done, and what should be done next. The report is signed on site by the client's contact, or confirmed by the client from an emailed link, and then it is locked. It can be downloaded, read through the API, or sent to another system.

It is **sold by contact sales**, not by plan. A company can add it to Service Pacts, or use it on its own without running agreements. It is **independent of any visit**: Service Pacts does not schedule or track visits, and a report never needs one. Links to a customer, site, agreement or equipment unit are optional shortcuts that save typing.

## 2. Problem it solves

Contractors sell and sign maintenance agreements, but nothing proves the work was done. Technicians write reports on paper or in other tools, which is slow, gets done late, and is often billed as extra time. Clients have no clean record, and the office cannot see what was found on site (for example a cracked belt that should become a quote).

## 3. Target audience

- **Technicians** of trade contractors (heating and cooling, plumbing, electrical, refrigeration) who work on site with a phone.
- **Office staff, owners and admins** of those contractors, who need the finished reports and want them in other systems.
- **The client's site contact**, who reads and signs or confirms a report.
- Companies that already use Service Pacts, and companies that want reports only.

Not for: clients who want to write their own reports, or companies that need work-order scheduling.

## 4. Objective of the current scope

Deliver a module a company can switch on, in which a technician can write a report in a few minutes on a phone, have it confirmed by the client, and the office can export it, with the AI helping only by proposing, never by deciding.

## 5. Features

**Essential:**

- A per-company module switch, set by Service Pacts staff, with a public page and a Contact sales button (no price).
- A technician role that sees only their own reports and no money.
- Reports with a number, units, a checklist, a description, recommended work, a client and a site, all without needing a visit.
- Starting a report from an accepted contract, which fills in the client, site, units and the checklist due that month.
- Sending a report with on-site sign-off, an emailed confirmation link, or no confirmation; a sent report is locked and a correction is a new version.
- A public confirmation page for the client.
- Export as JSON and CSV, API and MCP read access, and an audit trail of who did what.
- AI "tidy my words" for the description, which only proposes.

**Desirable (in this scope, built after the essentials):**

- A stored PDF of a sent report, with the company's logo.
- Photos attached to units, and a signature drawn on the phone, in private storage with location data removed.
- A webhook when a report is confirmed.
- Dictation (speech to a draft), checklist suggestions from what the technician said, and reading a nameplate from a photo.
- Offline drafts on the phone.
- A retention and deletion rule for personal data.

## 6. Out of scope

- Scheduling, dispatching and visit or time tracking (decision 23 of the project stands).
- Prices, quotes and invoices inside a report. A recommended-work line does not carry money.
- **Turning a deficiency into a draft quote** and **AI capture sessions with smart glasses** (hands-free, the AI "sees" the job). Both need photos, dictation and the stored PDF first, and the glasses need a check of what the device makers currently let third-party apps do. They get their own PRD later; this scope leaves the door open by attaching photos to units and keeping the AI proposal-only.
- Client accounts or a client portal for reports (the client uses a one-time link).
- Estimators and viewers reading reports (assumption of the owner, 2026-12-12, open for confirmation).
- Signatures from more than one person per report, and countersigning by the contractor.
- Editing a sent report in place.
- Translating reports.

## 7. Business rules

- Rule 1: Access to the module is a company-level switch set by Service Pacts staff. Members cannot switch it on or off.
- Rule 2: Owners and admins read and act on every report of their company. A technician reads, edits, sends and corrects only reports they wrote, and cannot export. Estimators and viewers have no access.
- Rule 3: A technician never sees prices, contract values, or any other company data beyond what a report needs (client, site, contact email, units, checklist tasks).
- Rule 4: A report is not tied to a visit. Customer, site, agreement and unit links are optional; a report keeps its own copy of client, site, units, checklist and work date.
- Rule 5: Statuses are draft, sent, awaiting confirmation, signed on site and confirmed. Only a draft is editable. The database, not only the screen, refuses to change a sent report.
- Rule 6: A correction is a new version with the same number and a higher version; the sent one stays as it was.
- Rule 7: A preventive maintenance report needs at least one unit and an answer on every checklist item before it can be sent; every report needs a description; a confirmation link needs the client's email; an on-site sign-off needs the signer's name.
- Rule 8: A confirmation link works once, expires after 14 days, and a new link retires the old one. The link carries a random token that is stored only as a hash.
- Rule 9: The AI proposes and the technician decides. It never ticks a checklist item, invents a reading or number, or saves anything by itself.
- Rule 10: Everything that happens to a report (created, edited, sent, signed, viewed, confirmed, exported) is recorded with who and when.
- Rule 11: Reports hold personal data of site contacts, so photos lose location data before storage, and a retention and deletion rule applies.

## 8. Main flows

### Flow 1 — Write and send a report from a contract

1. The technician opens Technical reports and taps New report.
2. They search an accepted contract; the client, site, units and this month's checklist fill in.
3. They answer each checklist item, add notes, and describe the work.
4. They tap Tidy my words, read the suggestion and accept or keep their own.
5. They add recommended work and save the draft.
6. They choose how the client confirms and send.
7. The client receives an email, opens the link, reads the report and confirms with their name.
8. The report becomes confirmed and locked.

### Flow 2 — Report on its own, signed on site

1. The technician starts a new report without a contract and types the client, site address and units.
2. They answer the checklist and describe the work.
3. They choose "client signs now", the contact signs and gives their name, and the report is sent and locked.

### Flow 3 — Correct a sent report

1. The technician or an admin opens a sent report and taps Create a correction.
2. A new draft with a higher version opens, filled with the sent content.
3. They change it and send it. The original stays on record.

### Flow 4 — The office uses reports elsewhere

1. An owner or admin opens a sent report and downloads JSON or CSV, or an integration reads it through the API or MCP.
2. Each read is recorded in the report's audit trail.

### Flow 5 — A company gets the module

1. The buyer reads the public page and taps Contact sales.
2. Service Pacts staff switch the module on for the company.
3. The company's owner adds technicians; the Technical reports link appears.

## 9. Acceptance criteria

- A company without the module sees no reports and gets a plain "not switched on" message; no report data is readable.
- A technician can create, edit, send and correct only their own reports, and cannot read any customer price, contract value or other member's report.
- A sent report cannot be edited or deleted by anyone, through the screen or directly in the database.
- A report cannot be sent until the rules in business rule 7 hold, and the screen lists what is missing.
- A confirmation link cannot be used twice, after 14 days, or after a newer link was made.
- An export, API read or MCP read of a draft is refused, and each read of a sent report is recorded.
- The AI never changes the report without the technician's explicit accept, and a suggestion that adds, drops or changes a number is discarded.
- Every screen works on a 375 px phone with touch targets of at least 44 px and no horizontal scroll.

## 10. Stack

The existing Service Pacts stack: Next.js (App Router, server components and server actions), TypeScript, Tailwind with shadcn/ui, Supabase (Postgres with row-level security, auth, storage), Stripe for billing, Resend for email, n8n for automation through the outbox, the Anthropic API for AI, and Vitest for tests. New needs this scope introduces: private file storage for photos, signatures and PDFs; an image step that removes location data; a speech-to-text service for dictation; an offline queue on the phone.

## 11. Stack rationale

Reusing the stack keeps one place for login, roles, billing, audit and API access. Row-level security and database triggers give the guarantees that matter (tenant isolation, a locked report) in the layer that cannot be bypassed by a screen bug. New services are limited to the parts the existing stack cannot do: speech to text and offline storage. Each new dependency or vendor needs the owner's approval, licence and privacy check.

## 12. Delivery phases

### Phase 1 — Foundation

Objective: who may use the module and what a report is.

- Spec 01 — Module switch per company
- Spec 02 — Technician role with no access to money
- Spec 03 — The report record: number, units, checklist, lock and audit

### Phase 2 — Writing a report

Objective: a technician can write and save a draft.

- Spec 04 — Report list and module-off state
- Spec 05 — Draft editor
- Spec 06 — Start from a contract

### Phase 3 — Sending and confirming

Objective: a report becomes a locked record the client has agreed to.

- Spec 07 — Send with a sign-off choice
- Spec 08 — Correction as a new version
- Spec 09 — Client confirmation link and page
- Spec 10 — Confirmation email and resend

### Phase 4 — Using reports elsewhere

Objective: a finished report can leave the product.

- Spec 11 — JSON and CSV export
- Spec 12 — API and MCP read access
- Spec 13 — Confirmation webhook
- Spec 14 — Stored PDF with the company logo

### Phase 5 — Media

Objective: evidence on the report.

- Spec 15 — Photos and signature in private storage

### Phase 6 — AI help

Objective: faster writing, with the technician in charge.

- Spec 16 — Tidy my words
- Spec 17 — Dictation to a draft
- Spec 18 — Checklist suggestions and nameplate reading

### Phase 7 — Field use and selling

Objective: works without signal, and can be sold.

- Spec 19 — Offline drafts
- Spec 20 — Retention and deletion of personal data
- Spec 21 — Public page with Contact sales

## 13. Detailed functional specifications

> Each specification is self-contained: a coding agent reads only the specification and its dependencies. "Built" notes say what already exists; remaining gaps are listed in the specification.

### Spec 01 — Module switch per company

- **Phase:** 1
- **Objective (what):** Technical reports is available to a company only when Service Pacts staff have switched it on for that company.
- **Intent (why):** The module is sold by contact sales as an add-on or on its own, so access is an entitlement, not a plan tier.
- **Context:** Existing companies, members and plans. Plans already gate the API and MCP; this switch is separate and applies on top. Built.
- **Actors:** Service Pacts staff (switch it on or off); every member (reads whether it is on).
- **Behavior description:** A company either has the module or not, optionally with an end date. When it does not, every report screen, action, export and API read behaves as if reports do not exist for that company. Members can ask whether their company has it; they cannot change it.
- **Inputs and outputs:** In: the company and a module key, set by staff. Out: a yes or no for the company, shown as the Technical reports link, or a "not switched on" message.
- **Data/entities involved (conceptual):** company module entitlement: company, module key, optional end date, who granted it.
- **States and transitions:** off → on (by staff); on → off or expired (by staff or by end date).
- **Business rules:** Rule 1.
- **Validations:** The end date, if given, must be in the future when set.
- **User flow (step by step):** 1. Staff grant the module. 2. A member reloads; the link appears. 3. Staff remove it; the link and all report access disappear.
- **Edge cases and errors:** A member tries to grant the module to their own company: refused. An expired module: reads as off. Existing reports of a company whose module was removed are kept but unreadable until it returns.
- **Impact on existing functionality:** The sidebar gains one conditional link. No change to agreements, customers or plans.
- **Acceptance criteria (Given/When/Then):**
  - Given a company without the module, When a member opens Technical reports, Then they see "not switched on" and no data.
  - Given a company with the module, When any owner reloads, Then the link is shown.
  - Given any member, When they try to add the module to their own company, Then it is refused.
- **Definition of done:** A test proves read access follows the switch and that members cannot write it.
- **Dependencies:** None.
- **Out of scope for this specification:** A staff screen to grant modules (done by staff directly for now); pricing.

### Spec 02 — Technician role with no access to money

- **Phase:** 1
- **Objective (what):** A new member role, technician, that can write reports and read only what a report needs.
- **Intent (why):** Contractors do not want technicians to see prices or other people's work, and a plain member must never read it by accident.
- **Context:** The existing roles (owner, admin, estimator, viewer), the Members page, invitations, and the rule that members read their company's data. Built.
- **Actors:** Owner or admin (invites a technician, changes roles); the technician.
- **Behavior description:** A technician is invited and shown as "Technician". They can read customers, contacts, sites, equipment and equipment-type checklists only for the purpose of writing a report, and nothing else about the company. The rule fails closed: any table not explicitly allowed is unreadable to a technician. They see only the Technical reports menu.
- **Inputs and outputs:** In: an invitation or role change to technician. Out: a member whose whole app is the reports list and editor.
- **Data/entities involved (conceptual):** membership role; the allowed reads (client, site, contact email, units, checklist tasks); a price-free contract search and prefill.
- **States and transitions:** any role ↔ technician by owner or admin; the last owner cannot be changed.
- **Business rules:** Rules 2 and 3.
- **Validations:** Only owners and admins may assign the role.
- **User flow (step by step):** 1. An admin invites a person as technician. 2. They accept and sign in. 3. They land on Technical reports, with no other menu.
- **Edge cases and errors:** A technician opens another page by address: they see an empty or refused page, never data. A frozen workspace keeps them able to read only.
- **Impact on existing functionality:** The role list, invitations, member changes and every existing read policy gain the technician case; a test lists every table and fails if a technician can read one not on the allowed list.
- **Acceptance criteria (Given/When/Then):**
  - Given a technician, When they read any table other than the allowed ones, Then they get no rows or are refused.
  - Given a technician, When they search contracts, Then no price or value is returned.
  - Given an estimator, When they try to open reports, Then they have no access.
- **Definition of done:** A database test loops over all tables and passes; the Members page offers the role.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** A technician seat price; per-site assignment.

### Spec 03 — The report record: number, units, checklist, lock and audit

- **Phase:** 1
- **Objective (what):** The stored report with its units and checklist, a number per company, a lock once sent, and an audit trail.
- **Intent (why):** A service report is evidence, so it must be consistent, numbered, and impossible to change quietly.
- **Context:** Companies, optional customer, site, agreement and equipment links. Built.
- **Actors:** The system; authors; owners and admins.
- **Behavior description:** A report has a type (preventive maintenance, diagnostic or other), a work date, a client name, a site address, an optional client email, a summary, a description, recommended work, an author, units each with tag, type, model, serial and checklist items (description, result, note), and a status. A new report takes the company's next number (TR-0001). The lock refuses edits and deletes of a sent report and its units and items, except the move to confirmed with sign-off. Each event is recorded.
- **Inputs and outputs:** In: the draft content. Out: a stored report readable by those allowed.
- **Data/entities involved (conceptual):** report, unit, checklist item, photo (later), event, with company ownership and optional links that clear if the linked record is removed.
- **States and transitions:** draft → sent / awaiting confirmation / signed on site; awaiting confirmation → confirmed; nothing else.
- **Business rules:** Rules 4, 5, 6, 10.
- **Validations:** Text length limits; work date a real date; checklist result one of done, not done, needs work, not applicable, or unanswered; up to 50 units and 100 items per unit.
- **User flow (step by step):** Not a screen: exercised through Specs 05, 07 and 08.
- **Edge cases and errors:** A direct database update of a sent report is refused; deleting a customer clears the link but not the report; two reports created at the same time get different numbers.
- **Impact on existing functionality:** None to existing tables.
- **Acceptance criteria (Given/When/Then):**
  - Given a sent report, When anyone updates or deletes it or its units, Then it is refused.
  - Given two new reports in one company, When saved, Then numbers differ and increase.
  - Given a report in company A, When a member of company B reads it, Then nothing is returned.
- **Definition of done:** Database tests prove the lock, numbering and isolation, including deliberate breaks being caught.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** Photos (Spec 15); the PDF reference beyond being set once.

### Spec 04 — Report list and module-off state

- **Phase:** 2
- **Objective (what):** A list of the reports a member may read, newest work first, and a clear state when the module is off.
- **Intent (why):** The place a technician returns to, and the office's overview.
- **Context:** Existing list pages and the app shell. Built; not yet run in a browser while signed in.
- **Actors:** Technicians, owners, admins.
- **Behavior description:** Each row shows number, version, client, type, site, work date, unit count, author and status; a row opens the report. Owners and admins see all reports; a technician sees theirs. An empty list invites writing the first report.
- **Inputs and outputs:** In: none. Out: the list, up to 200 rows.
- **Data/entities involved (conceptual):** report summaries.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 1 and 2.
- **Validations:** Not applicable.
- **User flow (step by step):** 1. Open Technical reports. 2. Scan the list. 3. Tap a row or New report.
- **Edge cases and errors:** More than 200 reports: the newest 200 show (search is out of scope here); a failed read shows the standard error page.
- **Impact on existing functionality:** A navigation link.
- **Acceptance criteria (Given/When/Then):**
  - Given a technician with two reports, When they open the list, Then they see exactly those.
  - Given module off, When opened, Then the not-switched-on message shows.
  - Given a 375 px phone, When the list shows, Then there is no horizontal scroll and rows are at least 44 px tall.
- **Definition of done:** Tests for the list and a browser pass at 375, 768 and 1440 px.
- **Dependencies:** Specs 01 to 03.
- **Out of scope for this specification:** Search and filters; pagination beyond 200.

### Spec 05 — Draft editor

- **Phase:** 2
- **Objective (what):** One screen to create and edit a draft, saved in one step.
- **Intent (why):** A technician on a phone needs a simple form, and a draft must never be half saved.
- **Context:** Specs 03 and 04; the existing form patterns of the app. Built as one long form; the planned five-step phone flow is not built.
- **Actors:** The author; owners and admins.
- **Behavior description:** The editor holds the type, work date, client, client email, site address, the author's name, units (tag, type, model, serial) each with checklist items answerable as done, not done, needs work or not applicable, notes, a summary, a description and recommended work (one per line). Save stores everything together or nothing. A unit keeps its identity across saves.
- **Inputs and outputs:** In: the form. Out: the saved draft and a return to the report.
- **Data/entities involved (conceptual):** as Spec 03.
- **States and transitions:** Only drafts open in the editor.
- **Business rules:** Rules 2, 4, 5.
- **Validations:** Client name and unit type required; email valid or empty; limits of Spec 03; the author's name required.
- **User flow (step by step):** 1. Fill in the form. 2. Save. 3. Return to the report.
- **Edge cases and errors:** Saving a report already sent: refused with a clear message; another company's report: not found; a failed save keeps the typed values.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a draft with two units, When one is removed and saved, Then only that unit and its items are gone and the other keeps its identity.
  - Given a sent report, When the editor saves, Then it is refused.
  - Given invalid input, When saving, Then the fields show what to fix and nothing is stored.
- **Definition of done:** Tests for save, update, refusals; browser pass with touch on phone and tablet.
- **Dependencies:** Specs 03, 04.
- **Out of scope for this specification:** Photos, dictation, the five-step wizard (the form may later be split into steps without changing behavior).

### Spec 06 — Start from a contract

- **Phase:** 2
- **Objective (what):** Search an accepted contract and fill the report from it.
- **Intent (why):** Saves typing and makes the checklist match what was sold; no prices reach a technician.
- **Context:** Customers, sites, equipment units, equipment-type checklist tasks (with the months they apply), accepted agreements. Built.
- **Actors:** The author.
- **Behavior description:** The new-report screen offers "Start from a contract". Searching returns up to 20 accepted contracts with client, site, address and number. Picking one fills client, site address, the site contact's email, the units on that site covered by the contract's service lines, and each unit's checklist for the month of the work date. Every item starts unanswered. The contract, customer and site links are saved. The technician can change everything.
- **Inputs and outputs:** In: a search text (up to 100 characters) and the work date. Out: contract options; the prefilled draft values.
- **Data/entities involved (conceptual):** accepted agreement, site, customer, contact email, equipment units, checklist tasks.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 3, 4, 9 (nothing is pre-ticked).
- **Validations:** Work date must be real; the contract must belong to the member's company and be accepted.
- **User flow (step by step):** 1. Type part of a client or site. 2. Pick a contract. 3. Review the filled form.
- **Edge cases and errors:** No match: say so and let the technician write without a contract; a contract with no covered units: units start empty; a seasonal task outside its month is left out; a contract of another company: not found.
- **Impact on existing functionality:** None to agreements.
- **Acceptance criteria (Given/When/Then):**
  - Given a contract with a task due only in April and a work date in December, When picked, Then that task is not in the checklist.
  - Given a technician, When searching, Then no price or contract value is in the results.
  - Given any pick, When the form fills, Then every checklist item is unanswered.
- **Definition of done:** Domain, action and database tests; browser pass.
- **Dependencies:** Specs 02, 05.
- **Out of scope for this specification:** Reusing units from past reports for a client with no contract.

### Spec 07 — Send with a sign-off choice

- **Phase:** 3
- **Objective (what):** Send a saved draft, choosing how the client confirms.
- **Intent (why):** The moment a report becomes evidence.
- **Context:** Specs 03, 05, 09, 10. Built; the on-site signature drawing is Spec 15.
- **Actors:** The author; owners and admins.
- **Behavior description:** A send panel shows three choices: the client signs now on site (needs the signer's name, optional role), the client confirms from an emailed link (needs the client's email), or no confirmation. It lists what is missing for the chosen choice and keeps Send disabled until clear. The database checks again. The result is signed on site, awaiting confirmation, or sent; the report locks. The panel sends the last saved version, so unsaved edits are not sent.
- **Inputs and outputs:** In: the choice, signer name and role. Out: the new status and, for a link, an email.
- **Data/entities involved (conceptual):** status, sign-off mode, name, role, time, who sent.
- **States and transitions:** draft → signed on site, awaiting confirmation or sent.
- **Business rules:** Rules 5, 7, 10.
- **Validations:** Rule 7.
- **User flow (step by step):** 1. Save the draft. 2. Choose how the client confirms. 3. Send. 4. See the new status.
- **Edge cases and errors:** Sent twice: second refused; email delivery fails: the report is sent and the screen says to send the link again; a technician sends another's report: refused.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a preventive maintenance draft with an unanswered item, When sending, Then it is refused naming the open items.
  - Given the on-site choice with no name, When sending, Then it is refused.
  - Given a sent report, When sending again, Then it is refused as locked.
- **Definition of done:** Tests at domain, action and database level; browser pass.
- **Dependencies:** Specs 03, 05.
- **Out of scope for this specification:** Drawing a signature (Spec 15).

### Spec 08 — Correction as a new version

- **Phase:** 3
- **Objective (what):** Turn a sent report into a new draft that corrects it.
- **Intent (why):** A signed report cannot be edited, but mistakes happen; the original must remain.
- **Context:** Spec 03. Built.
- **Actors:** The author; owners and admins.
- **Behavior description:** On a sent report, "Create a correction" copies content, units and checklist into a new draft with the same number and the next version, authored by the person who made it. The sent version is unchanged. Only the latest version can be corrected.
- **Inputs and outputs:** In: the report and the author's name. Out: the new draft.
- **Data/entities involved (conceptual):** report with a link to the version it corrects.
- **States and transitions:** creates a draft; the old one stays.
- **Business rules:** Rule 6.
- **Validations:** The report must not be a draft and must be the latest version.
- **User flow (step by step):** 1. Open a sent report. 2. Tap Create a correction. 3. Edit and send the new version.
- **Edge cases and errors:** A draft: "edit it instead"; an older version: "a newer version exists"; no access: not found.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a sent report, When corrected, Then a draft with version +1 and the same number exists and the original is unchanged.
  - Given a report with a newer version, When correcting the old one, Then it is refused.
- **Definition of done:** Database and action tests.
- **Dependencies:** Spec 07.
- **Out of scope for this specification:** A visible diff between versions.

### Spec 09 — Client confirmation link and page

- **Phase:** 3
- **Objective (what):** A public page where the client reads a report and confirms it once.
- **Intent (why):** The client's agreement makes the report stronger evidence without making them create an account.
- **Context:** Sent reports awaiting confirmation. Public customer pages already exist for agreements; this follows the same token pattern. Built; applied to the hosted project.
- **Actors:** The client's contact (no account); the system.
- **Behavior description:** The link holds a random token that is stored only as a hash. The page shows the report (company, number, version, type, date, client, site, summary, description, units with checklist results and notes, recommended work, technician) and a form for the client's name and optional role. Confirming sets the report to confirmed with name, role and time, and uses up the link. Viewing is logged at most every 10 minutes. The page carries no ids, emails or prices and is not indexed.
- **Inputs and outputs:** In: the token and the client's name. Out: the page, then a thank-you.
- **Data/entities involved (conceptual):** confirmation link: report, token hash, expiry, used time.
- **States and transitions:** awaiting confirmation → confirmed.
- **Business rules:** Rules 7, 8, 10.
- **Validations:** Token shape checked before any lookup; name required, up to 200 characters.
- **User flow (step by step):** 1. Open the link. 2. Read. 3. Type name and confirm.
- **Edge cases and errors:** Unknown token: "this link does not work"; expired: "ask the company for a new one"; used: "already confirmed"; a report corrected after sending: the old link still shows that version (the link belongs to it).
- **Impact on existing functionality:** A new public address, in the public paths and rate limits.
- **Acceptance criteria (Given/When/Then):**
  - Given a valid link, When the client confirms, Then the report is confirmed with their name and the link no longer works.
  - Given an expired link, When confirming, Then it is refused and the report stays awaiting.
  - Given a new link was made, When the old one is used, Then it reads as not working.
- **Definition of done:** Database recipe with deliberate breaks caught; action tests; browser pass on the public page.
- **Dependencies:** Spec 07.
- **Out of scope for this specification:** Requiring a code sent to the client's phone; client signatures drawn.

### Spec 10 — Confirmation email and resend

- **Phase:** 3
- **Objective (what):** Email the client the link and let the author send it again.
- **Intent (why):** The link only works if it reaches the client.
- **Context:** The existing transactional email sender. Built; live sending needs the email provider settings.
- **Actors:** The author, owners, admins; the client.
- **Behavior description:** When a report is sent for link confirmation, the client receives one email naming the company, technician and report number, with the link and its expiry. It has no attachment and no money wording. A "Send the link again" button on a report awaiting confirmation makes a new link, retires the old, and sends again.
- **Inputs and outputs:** In: the report. Out: an email to the client address; a message on screen.
- **Data/entities involved (conceptual):** the confirmation link; the email.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 8, 10.
- **Validations:** The client email must exist; names are escaped in the email.
- **User flow (step by step):** Send → email arrives. Or: open the report → Send the link again.
- **Edge cases and errors:** Email provider down: the screen says the report was sent but the email failed and offers resend; no client email: says so; a report not awaiting confirmation: resend refused.
- **Impact on existing functionality:** Uses the existing sender only.
- **Acceptance criteria (Given/When/Then):**
  - Given a link send, When the email is built, Then it contains the link and expiry and no price, and names are escaped.
  - Given a resend, When completed, Then the previous link no longer works.
- **Definition of done:** Tests on the email and on both actions; a live send with real provider settings, recorded.
- **Dependencies:** Specs 07, 09.
- **Out of scope for this specification:** Reminders, attaching the PDF (Spec 14 may add it), sending to several addresses.

### Spec 11 — JSON and CSV export

- **Phase:** 4
- **Objective (what):** Download a sent report as JSON or CSV.
- **Intent (why):** Reports must flow into other systems; the format must stay stable.
- **Context:** Specs 03, 07. Built; applied to the hosted project.
- **Actors:** Owners and admins.
- **Behavior description:** A sent report shows Download JSON and Download CSV. JSON is a versioned format (schema 1): report number, version, status, date, type, technician, client, links, summary, description, units with checklist, recommended work and sign-off. CSV has one row per checklist item and neutralizes cells that start like a spreadsheet formula. Each export is written to the audit trail first; if that fails no file is sent.
- **Inputs and outputs:** In: the report and a format. Out: a file named after the report and version.
- **Data/entities involved (conceptual):** the stored report; an export event.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 2, 5, 10.
- **Validations:** The report must not be a draft; format json or csv.
- **User flow (step by step):** Open a sent report → Download.
- **Edge cases and errors:** A technician, estimator, company without the module: not found; a draft: not found; signed out: sign in.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a client name starting with "=", When exporting CSV, Then the cell is prefixed so it is not a formula.
  - Given an export, When it succeeds, Then an exported event exists with who made it.
- **Definition of done:** Route and domain tests; database recipe for the event.
- **Dependencies:** Spec 07.
- **Out of scope for this specification:** Bulk export of many reports; a PDF (Spec 14).

### Spec 12 — API and MCP read access

- **Phase:** 4
- **Objective (what):** Let the company's scripts and AI assistants search and read sent reports.
- **Intent (why):** Reports must be reachable by the tools the company already uses.
- **Context:** The existing REST API and MCP tools and their plan access (Team and Business). Built.
- **Actors:** Members using an API token or an AI assistant.
- **Behavior description:** Two read tools, also two REST routes: search reports (status, text, limit) and get one sent report in schema 1. They need the module and the report rules: owners and admins read all, a technician only their own. A draft is not readable. Each get is audited and fails closed if the audit fails.
- **Inputs and outputs:** In: search text, status, report id. Out: summaries or the schema 1 report.
- **Data/entities involved (conceptual):** reports and events.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 1, 2, 3, 10.
- **Validations:** Arguments checked strictly; any argument naming a company or role is refused.
- **User flow (step by step):** An assistant calls search, then get.
- **Edge cases and errors:** Module off: plain refusal; other member's report: "no report with that id"; Starter plan: refused by the existing plan gate.
- **Impact on existing functionality:** The tool list and OpenAPI document gain two entries.
- **Acceptance criteria (Given/When/Then):**
  - Given a technician, When reading another technician's report, Then it is not found.
  - Given module off, When searching, Then a plain refusal and no data.
- **Definition of done:** Dispatcher and route tests; a live check with an MCP client, recorded.
- **Dependencies:** Specs 01, 02, 11.
- **Out of scope for this specification:** Writing reports through the API or MCP.

### Spec 13 — Confirmation webhook

- **Phase:** 4
- **Objective (what):** Notify an address chosen by the company when a report is confirmed (and, optionally, sent).
- **Intent (why):** Other systems should react without polling.
- **Context:** The existing outbox and n8n automation; a signing scheme already exists for callbacks. Built 2026-12-13 as its own lane next to the outbox. Owner decisions recorded: the address is set by the company, messages are signed with HMAC-SHA256, delivery goes through n8n.
- **Actors:** Owners and admins (configure); the system.
- **Behavior description:** An owner or admin sets one HTTPS address and sees a signing secret once. When a report is confirmed, a message with the report number, version, status and a link to read it through the API is queued and delivered with a signature and retries; failures are visible.
- **Inputs and outputs:** In: the address. Out: signed HTTP messages.
- **Data/entities involved (conceptual):** webhook setting per company; delivery attempts.
- **States and transitions:** pending → delivered or failed.
- **Business rules:** Rules 1, 2, 10; the message carries no personal data beyond identifiers.
- **Validations:** HTTPS only; no private network addresses; the address is tested on save.
- **User flow (step by step):** Configure → confirm a report → receiver gets a signed message.
- **Edge cases and errors:** Receiver down: retries then failed and shown; secret lost: regenerate.
- **Impact on existing functionality:** Uses the outbox.
- **Acceptance criteria (Given/When/Then):**
  - Given a configured address, When a report is confirmed, Then exactly one signed message is queued.
  - Given a private network address, When saving, Then it is refused.
- **Definition of done:** Tests on signing, queuing and refusals; an owner decision on where messages are sent and how they are signed recorded first.
- **Dependencies:** Specs 09, 12.
- **Out of scope for this specification:** Webhooks for drafts; several addresses.

### Spec 14 — Stored PDF with the company logo

- **Phase:** 4
- **Objective (what):** A PDF of a sent report, stored once, that can be downloaded and attached to the email.
- **Intent (why):** Clients and auditors expect a document; a stored copy with a fingerprint proves it did not change.
- **Context:** The existing PDF renderer and company logo; private storage from Spec 15. Not built.
- **Actors:** The system; owners, admins and the author.
- **Behavior description:** When a report is sent, a PDF is made from the locked content and the company logo, stored privately, and its fingerprint saved on the report; it is set once and never replaced. A Download PDF button and, optionally, the email link use it.
- **Inputs and outputs:** In: the sent report. Out: a PDF and a fingerprint.
- **Data/entities involved (conceptual):** PDF location and SHA-256 on the report.
- **States and transitions:** Set once at or after sending.
- **Business rules:** Rules 5, 10.
- **Validations:** The report must be sent; the fingerprint must match the stored file when read.
- **User flow (step by step):** Open a sent report → Download PDF.
- **Edge cases and errors:** Rendering fails: the report stays sent and the PDF is retried; a corrected version gets its own PDF.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a sent report, When the PDF is stored, Then its fingerprint is saved and a second attempt to change it is refused.
- **Definition of done:** Render and storage tests and a visual check of the file.
- **Dependencies:** Specs 07, 15.
- **Out of scope for this specification:** Custom PDF layouts per company.

### Spec 15 — Photos and signature in private storage

- **Phase:** 5
- **Objective (what):** Attach photos to units and draw a signature on the phone.
- **Intent (why):** Evidence of the work and of the client's agreement.
- **Context:** The existing private storage pattern. Not built. Needs two owner decisions: how location data is removed from photos, and the retention rule.
- **Actors:** The author.
- **Behavior description:** The technician takes or picks photos for a unit (up to 20, 10 MB each, JPEG, PNG, WebP or HEIC) with a caption. Location data is removed before storage. Files are private and shown through short-lived links. A signature drawn on screen is stored for on-site sign-off. A sent report's photos cannot change.
- **Inputs and outputs:** In: images and a drawn signature. Out: stored files and thumbnails.
- **Data/entities involved (conceptual):** photo: unit, caption, order, size, file location; signature image.
- **States and transitions:** Locked with the report.
- **Business rules:** Rules 5, 11.
- **Validations:** Type, size and count limits; the file really is an image.
- **User flow (step by step):** In a unit, Add photo → caption → continue.
- **Edge cases and errors:** Too large: refused with the limit; upload fails: kept to retry; another company's file path: refused.
- **Impact on existing functionality:** Storage policies.
- **Acceptance criteria (Given/When/Then):**
  - Given a photo with location data, When stored, Then the stored copy has none.
  - Given a member of another company, When asking for a file, Then it is refused.
- **Definition of done:** Upload, isolation and metadata tests.
- **Dependencies:** Specs 03, 05.
- **Out of scope for this specification:** Video; annotating photos.

### Spec 16 — Tidy my words

- **Phase:** 6
- **Objective (what):** Offer a clearer wording of the description, which the technician accepts or ignores.
- **Intent (why):** Technicians write fast and rough; the client reads it.
- **Context:** The existing AI service. Built; needs the AI key set to run live.
- **Actors:** The author.
- **Behavior description:** A button sends only the typed description to the AI. The AI may reword in the past tense and plain sentences but may not add a fact, part, cause, reading, count or recommendation. If a number was added, dropped or changed, the suggestion is discarded. The technician sees the suggestion and chooses Use this or Keep mine. Nothing is saved by the AI.
- **Inputs and outputs:** In: 15 to 4,000 characters. Out: a proposed text or a short message.
- **Data/entities involved (conceptual):** the description text only; no client, site or company data.
- **States and transitions:** Not applicable.
- **Business rules:** Rule 9.
- **Validations:** Length; module on; a writer's role.
- **User flow (step by step):** Tap Tidy my words → read → Use this or Keep mine.
- **Edge cases and errors:** AI unavailable: "your words are unchanged"; numbers changed: discarded; too short: "write a little more".
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a suggestion with a new number, When returned, Then it is discarded and the user is told.
  - Given any suggestion, When the technician does nothing, Then the description is unchanged.
- **Definition of done:** Tests for the request, the check and every failure; a live run recorded.
- **Dependencies:** Spec 05.
- **Out of scope for this specification:** A per-member usage limit (needed before wide release); tidying other fields.

### Spec 17 — Dictation to a draft

- **Phase:** 6
- **Objective (what):** Speak what was done and get a proposed description.
- **Intent (why):** Typing on a roof is slow.
- **Context:** Needs a speech-to-text service, an owner decision. Not built.
- **Actors:** The author.
- **Behavior description:** The technician records a short note; it is turned to text, shown for correction, and then handled as Spec 16. Audio is not stored after conversion unless the owner decides otherwise.
- **Inputs and outputs:** In: audio up to a set length. Out: text to edit.
- **Data/entities involved (conceptual):** transient audio; text.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 9, 11.
- **Validations:** Length and size limits; microphone permission.
- **User flow (step by step):** Tap the microphone → speak → review text → tidy or accept.
- **Edge cases and errors:** No signal: the note is kept on the phone (Spec 19); permission denied: explain how to type instead; unclear audio: the text is shown for correction.
- **Impact on existing functionality:** New service and a privacy notice.
- **Acceptance criteria (Given/When/Then):**
  - Given a recording, When converted, Then the text appears in the editor and nothing is saved until the technician saves.
- **Definition of done:** Conversion and failure tests; privacy review.
- **Dependencies:** Specs 05, 16; owner decision on the vendor.
- **Out of scope for this specification:** Live captions; speaker detection.

### Spec 18 — Checklist suggestions and nameplate reading

- **Phase:** 6
- **Objective (what):** Suggest checklist answers from what the technician said, and read model and serial from a nameplate photo.
- **Intent (why):** Fewer taps, fewer typing errors.
- **Context:** Needs Specs 15 and 17. Not built.
- **Actors:** The author.
- **Behavior description:** Suggestions appear next to items as proposals ("said: filters replaced → done?") and are never applied until tapped. A nameplate photo proposes model and serial for a unit; the technician confirms or edits.
- **Inputs and outputs:** In: the dictated text, a photo. Out: proposals.
- **Data/entities involved (conceptual):** proposals only; stored values are what the technician accepts.
- **States and transitions:** Not applicable.
- **Business rules:** Rule 9.
- **Validations:** A suggestion can only point to an existing item; readings must be visible in the photo.
- **User flow (step by step):** Review proposals → tap to accept or dismiss.
- **Edge cases and errors:** Low confidence: no proposal; contradictory statements: none applied.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a proposal, When the technician does nothing, Then the item stays unanswered.
- **Definition of done:** Tests that nothing is applied without a tap.
- **Dependencies:** Specs 15, 17.
- **Out of scope for this specification:** Reading gauges or measurements.

### Spec 19 — Offline drafts

- **Phase:** 7
- **Objective (what):** Write and save a draft with no signal and upload it later.
- **Intent (why):** Mechanical rooms and roofs often have no signal.
- **Context:** The phone browser. Not built.
- **Actors:** The author.
- **Behavior description:** Edits are kept on the phone and shown as "not uploaded yet"; when signal returns they upload. If the same draft changed elsewhere, the technician chooses which version to keep. Sending needs signal.
- **Inputs and outputs:** In: edits. Out: an upload when online.
- **Data/entities involved (conceptual):** a local copy of the draft.
- **States and transitions:** local only → uploaded.
- **Business rules:** Rules 5, 11 (local data is removed once uploaded and when the person signs out).
- **Validations:** As Spec 05 on upload.
- **User flow (step by step):** Edit offline → see the pending marker → reconnect → upload.
- **Edge cases and errors:** A report was sent meanwhile: the local copy is offered as a correction; storage full: warn.
- **Impact on existing functionality:** The editor gains a pending state.
- **Acceptance criteria (Given/When/Then):**
  - Given offline edits, When signal returns, Then they upload once and the marker clears.
- **Definition of done:** Offline test with the network cut and restored.
- **Dependencies:** Spec 05.
- **Out of scope for this specification:** Offline sending; offline photo upload beyond queuing.

### Spec 20 — Retention and deletion of personal data

- **Phase:** 7
- **Objective (what):** A written retention period and a deletion path for site contacts' personal data.
- **Intent (why):** Privacy law (PIPEDA, LGPD) and trust, while keeping signed reports immutable.
- **Context:** Reports hold names and emails of site contacts. Not built; the period and the exception rule are owner decisions.
- **Actors:** Owners and admins; Service Pacts staff.
- **Behavior description:** After the retention period, or on a request, the contact's personal data can be removed from a locked report through an audited exception that keeps the report's technical content.
- **Inputs and outputs:** In: the report and the reason. Out: a redacted report and an audit entry.
- **Data/entities involved (conceptual):** sign-off name and role, client email, photos of people.
- **States and transitions:** locked report → redacted (audited).
- **Business rules:** Rules 5, 10, 11.
- **Validations:** Owner or admin; a reason is required.
- **User flow (step by step):** Open the report → Remove personal data → confirm.
- **Edge cases and errors:** A report in dispute: owner decides; files in backups: documented delay.
- **Impact on existing functionality:** An exception to the lock.
- **Acceptance criteria (Given/When/Then):**
  - Given a redaction, When completed, Then personal fields are empty, technical content is unchanged and an audit entry exists.
- **Definition of done:** Database test of the exception and the audit; owner approval of the period.
- **Dependencies:** Specs 03, 15.
- **Out of scope for this specification:** Automatic deletion jobs (a follow-up once the period is decided).

### Spec 21 — Public page with Contact sales

- **Phase:** 7
- **Objective (what):** A public page that explains the module and lets a buyer contact sales, with no price.
- **Intent (why):** The module is sold by contact.
- **Context:** The existing public site. Built; checked in a browser at 375, 768 and 1440 px.
- **Actors:** Visitors.
- **Behavior description:** The page explains write, send and keep; use with Service Pacts or alone; locked reports, no prices for technicians, export; and has two Contact sales buttons that open an email to the sales address with a short question. It states only what exists today.
- **Inputs and outputs:** In: none. Out: the page.
- **Data/entities involved (conceptual):** None stored.
- **States and transitions:** Not applicable.
- **Business rules:** No customers, testimonials, results or prices are claimed; features not built are not named.
- **Validations:** Copy check on banned claims.
- **User flow (step by step):** Read → Contact sales.
- **Edge cases and errors:** No email app: the address is shown in text.
- **Impact on existing functionality:** A header and footer link, sitemap entry.
- **Acceptance criteria (Given/When/Then):**
  - Given a 375 px phone, When the page loads, Then there is no horizontal scroll and the buttons are at least 44 px.
  - Given the page, When read, Then no price appears.
- **Definition of done:** Site tests and the browser pass (done).
- **Dependencies:** None.
- **Out of scope for this specification:** A contact form that stores data.

## 14. Recommended implementation order

1. Specs 01 to 03 (foundation: entitlement, role, record).
2. Specs 04 to 06 (write a draft).
3. Specs 07 to 10 (send, correct, confirm).
4. Specs 11 and 12 (export and read access), then 21 (public page).
5. Spec 15 (photos and signature), then 14 (PDF), then 13 (webhook, after the owner's decision).
6. Specs 16, 17, 18 (AI help, one at a time; 17 after the vendor decision; 18 after photos).
7. Spec 19 (offline), then 20 (retention, after the owner's decision).

This order puts the guarantees first (who may see what, and a locked record), then the writing and confirming that make the module usable, and the media and AI help last, because they depend on storage and on owner decisions. Each step can be released on its own.
