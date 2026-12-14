# PRD — Technical Reports: live field assistant

> Type: Feature PRD · Date: 2026-12-13
> **Status:** Awaiting implementation
>
> **Progress (2026-12-13):** Specs 01, 02 and 03 are built, and Spec 05 (nameplate reading) and the hands-full screen are built (2026-12-14); photos kept in a session and added after saving are built too; the daily time, wake phrase and resume are built too (2026-12-14). All eight specs are built; Status stays "Awaiting implementation" until the signed-in browser pass and a real phone test are done. Status stays "Awaiting implementation" until all specs are done.
>
> Builds on `docs/prd/feature-technical-reports.md` (drafts, dictation, "Tidy my words", photos, retention) and replaces the "record, then review" shape of `docs/prd/feature-technical-reports-capture-and-glasses.md` for the phone. That PRD's safety, consent and retention specs (05, 06) still apply and are reused here. Glasses (its Spec 07) stay a later source for the same session.

## 1. Overview

The **live field assistant** is a spoken conversation with the AI while the technician works. The technician says "Hey assistant, I'm on the rooftop unit at the Maple Street clinic". The assistant answers out loud, asks what it needs, watches through the phone camera, listens as the technician talks, and builds the report as the work goes. At the end it reads back a summary, and the technician approves the report.

It is for the Field Reports module (the "plus" option). The form editor remains for people who prefer typing and for offline work.

## 2. Problem it solves

A form, even a good one, makes the technician stop work to type. The real job is talking: "belt is cracked, replacing it, filters are clogged". A coworker listening would remember it all and write it up. The assistant plays that coworker, so the report is a by-product of the work rather than a task after it.

## 3. Target audience

- **Technicians** of trade contractors with the Field Reports module, on a phone, on site.
- **Owners and admins**, who receive reports with better evidence and less delay.
- Not for: customers, or companies without the module.

## 4. Objective of the current scope

A technician can start a session by tap or by saying a wake phrase, hold a spoken conversation while the phone camera watches the work, and end with a complete draft report that they review and approve. The AI proposes only. Nothing is final until the technician approves.

## 5. Features

**Essential:**

- Start by tap, or by a wake phrase while the screen is on and the app is open.
- Spoken two-way conversation: the technician speaks, the assistant answers in a natural voice, and the words also appear on screen.
- The phone camera shows the assistant the work; it can take photos when asked ("take a photo of the nameplate") or when the technician says "photo".
- The assistant builds the report live: the job, the units worked on, the work done, the checks, with a visible running draft.
- The assistant asks short follow-up questions for what is missing ("what is the unit's tag?"), and never more than one at a time.
- Interrupt anytime: the technician can talk over the assistant and it stops.
- Review and approve at the end, reusing the existing report editor and send flow.

**Desirable (same scope, after the above works in the field):**

- Hands-free mode with an earbud or the phone mounted.
- Resume a session that was interrupted.

## 6. Out of scope

- Glasses (see the capture PRD, Spec 07); the same session design must allow them later.
- Listening with the screen off, or a wake phrase from a locked phone (not reliable in a browser).
- Continuous video recording or storage, face recognition, identifying people.
- The AI deciding pass or fail on a reading, or reading gauges.
- Sending, signing or confirming a report without the technician's approval.
- Showing prices. The technician sees none.
- Turning a deficiency into a quote.

## 7. Business rules

- Rule 1: The AI proposes and the technician decides. Nothing is saved to the report as final, and nothing is sent, until the technician approves.
- Rule 2: The assistant never invents a reading, a unit tag, a part or a value. When it did not hear or see something clearly, it asks.
- Rule 3: The session is visibly on at all times (on-screen indicator and a spoken "I'm listening" on start). Nothing records when it is not shown.
- Rule 4: Raw audio and unkept video frames are not stored. Only the transcript text and the photos the technician keeps are kept, and the transcript is part of the draft's history.
- Rule 5: Before the first session on a device the technician reads a short notice to get the site contact's agreement when people are present; it can be reopened.
- Rule 6: Photos follow the module rules: private storage, location data removed, up to 20 per unit, locked once the report is sent.
- Rule 7: The wake phrase works only while the app is open with the screen on, and can be turned off. It listens for the phrase on the device and sends nothing to the AI until it hears it.
- Rule 8: A technician has a daily allowance for assistant minutes, like "Tidy my words", set by the company. When it is used up, the form editor still works.
- Rule 9: A session belongs to one draft report and one author. Technicians see only their own sessions.
- Rule 10: Everything the AI hears or sees goes only to the AI services already approved for the module, for the session only.

## 8. Main flows

### Flow 1 — Tap to start

1. The technician opens Field Reports and taps "Talk to the assistant".
2. First time on the device: a short notice about recording near people; they tap Continue and allow microphone and camera.
3. The assistant says: "Hi, I'm listening. What job are you on?"
4. The technician: "Rooftop unit at Maple Street clinic, annual service."
5. The assistant confirms the customer and site it matched, or asks which one.
6. The technician works and talks. The assistant watches, answers, asks one short question when something is missing, and keeps the running draft updated on screen.
7. The technician says "that's it" or taps End.
8. The assistant reads a short summary and asks if anything is missing.
9. The technician opens the draft in the editor, fixes anything, and approves.

### Flow 2 — Wake phrase

1. With the app open and the screen on, the technician says the wake phrase.
2. The session starts as in Flow 1, from step 3, with the notice already accepted.

### Flow 3 — Interrupted

1. The connection drops, the phone locks, or the app closes.
2. The session keeps what was heard and kept so far in the draft, marked as interrupted.
3. On return the technician can resume or finish in the editor.

## 9. Acceptance criteria

- The technician can start a session by tap, and by wake phrase when it is on.
- The assistant answers out loud within a short, natural delay, and shows the same words on screen.
- When the technician speaks over the assistant, it stops speaking.
- The assistant adds to the draft as the technician speaks, and the technician sees it.
- The assistant never states a value it did not hear or see; it asks.
- Nothing is approved, sent or confirmed by the assistant.
- A technician sees no prices.
- The session shows it is on, and stops all capture when ended.
- When the allowance is used up or the network is lost, the form editor still works and nothing is lost.

## 10. Stack

The project's existing stack: Next.js app, Supabase (auth, database, private storage), the existing AI and speech adapters behind the ports in the application layer, and the existing module gate. New needs this feature introduces: a **streaming speech-to-text** service, a **spoken-voice** (text-to-speech) service, a **vision-capable AI** that can look at camera frames, and a **real-time connection** between phone and server. These are product requirements; the choice of provider belongs to the implementation stage and needs approval (licence, cost, data handling).

## 11. Stack rationale

The module already has dictation, a tidy-up AI, photos, an allowance, a module gate and a locked-report rule. The assistant reuses all of them. Only the live audio, voice and frame handling are new.

## 12. Delivery phases

### Phase 1 — Voice conversation
Objective: talk to the assistant and watch the draft fill.
- Spec 01 — Start, notice and indicator
- Spec 02 — Spoken conversation
- Spec 03 — The assistant builds the draft

### Phase 2 — Seeing the job
Objective: the camera is part of the conversation.
- Spec 04 — Camera and photos on request
- Spec 05 — Nameplate and unit matching

### Phase 3 — Wake phrase and limits
Objective: hands-free start and a safe allowance.
- Spec 06 — Wake phrase
- Spec 07 — Daily allowance and fallback
- Spec 08 — Interruptions and resume

## 13. Detailed functional specifications

### Spec 01 — Start, notice and indicator

- **Phase:** 1
- **Objective (what):** The technician starts a session by tap, sees a clear "on" indicator, and ends it.
- **Intent (why):** Trust. People near the work must be able to tell the assistant is listening.
- **Context:** Field Reports module, technician and admin roles, existing module gate. The capture PRD's Specs 05 and 06 define the notice, indicator and what is kept.
- **Actors:** Technician, admin, owner.
- **Behavior description:** A "Talk to the assistant" button opens the session screen. First time on a device, a notice about recording near people appears and must be accepted. The browser asks for microphone and camera permission. While active, a persistent indicator shows the session is on, and the assistant says it is listening. End stops microphone and camera at once.
- **Inputs and outputs:** In: tap, permissions. Out: an active session with an indicator; a draft report linked to it.
- **Data/entities involved (conceptual):** Session: author, draft report, started, ended, state (active, ended, interrupted).
- **States and transitions:** active → ended; active → interrupted → resumed or ended.
- **Business rules:** Rules 3, 4, 5, 9.
- **Validations:** Module enabled; role allowed; permissions granted.
- **User flow (step by step):** 1. Tap. 2. Accept notice once. 3. Allow permissions. 4. Hear greeting. 5. Work. 6. End.
- **Edge cases and errors:** Permission refused: say so plainly and offer the form editor. No module: button not shown. Camera refused: continue voice-only.
- **Impact on existing functionality:** A new entry point beside the existing editor; reports remain the same.
- **Acceptance criteria (Given/When/Then):**
  - Given the module is on, When a technician taps the button for the first time, Then the notice shows before any capture starts.
  - Given a session is active, When the technician taps End, Then microphone and camera stop and the indicator disappears.
  - Given a company without the module, When the page loads, Then no assistant button shows.
- **Definition of done:** Start, indicator and end work on phone, with the notice remembered per device.
- **Dependencies:** None.
- **Out of scope for this specification:** Conversation and report building.

### Spec 02 — Spoken conversation

- **Phase:** 1
- **Objective (what):** A natural two-way spoken conversation, with the words shown on screen.
- **Intent (why):** The core promise: it feels like talking to a person.
- **Context:** Existing dictation (speech to text) and "Tidy my words".
- **Actors:** Technician.
- **Behavior description:** The technician speaks; speech is turned into text as they talk; the assistant replies in a short spoken answer and the same words appear on screen. The assistant speaks in short sentences, one question at a time. When the technician speaks over it, it stops and listens.
- **Inputs and outputs:** In: speech. Out: spoken and written replies; a transcript.
- **Data/entities involved (conceptual):** Transcript turns: speaker, text, time.
- **States and transitions:** listening, thinking, speaking, paused.
- **Business rules:** Rules 2, 4, 10.
- **Validations:** Unclear or noisy speech: the assistant asks to repeat rather than guess.
- **User flow (step by step):** 1. Speak. 2. See live words. 3. Hear reply. 4. Interrupt if needed.
- **Edge cases and errors:** Silence: the assistant waits, and after a long pause asks "still there?" once. Loud site noise: shows "I couldn't hear that" and asks again. Network loss: see Spec 08.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given an active session, When the technician speaks, Then their words appear within a moment.
  - Given the assistant is speaking, When the technician starts talking, Then it stops.
  - Given unclear speech, When the assistant cannot make it out, Then it asks and does not guess.
- **Definition of done:** A full conversation works on a real phone on site with background noise.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** Writing into the report.

### Spec 03 — The assistant builds the draft

- **Phase:** 1
- **Objective (what):** As the technician talks, the assistant fills the draft: job, units, work done, checks, notes.
- **Intent (why):** The report is a by-product of the work.
- **Context:** The five-step editor and its report fields. Customer, site and unit data already exist.
- **Actors:** Technician; assistant as proposer.
- **Behavior description:** The assistant turns what it heard into proposals in the draft, shown live in a running panel. The technician can say "no, change that" or tap to edit. The assistant asks one short question for each missing required field. At the end it reads a summary and asks what is missing.
- **Inputs and outputs:** In: transcript. Out: a draft report with proposals marked as AI-proposed until the technician accepts or edits them.
- **Data/entities involved (conceptual):** Draft report fields, proposal marks.
- **States and transitions:** proposed → accepted/edited/dismissed.
- **Business rules:** Rules 1, 2, 7 of the module; no prices.
- **Validations:** Customer and site matched to existing records or asked; unit matched or asked.
- **User flow (step by step):** 1. Say the job. 2. Assistant matches. 3. Describe work. 4. See draft grow. 5. End. 6. Hear summary. 7. Open editor.
- **Edge cases and errors:** Two customers match: asks which. Nothing matches: offers to continue without and fix later. A correction: the latest statement wins.
- **Impact on existing functionality:** The editor shows AI-proposed marks.
- **Acceptance criteria (Given/When/Then):**
  - Given the technician says a job, When it matches one customer and site, Then the draft shows them.
  - Given a required field is missing, When the assistant asks, Then it asks one question at a time.
  - Given the technician never confirms a proposal, When they open the draft, Then it is still marked as proposed and not approved.
- **Definition of done:** A spoken job produces a complete draft that passes the editor's own validation after review.
- **Dependencies:** Specs 01, 02.
- **Out of scope for this specification:** Photos, nameplates.

### Spec 04 — Camera and photos on request

- **Phase:** 2
- **Objective (what):** The assistant sees through the phone camera and keeps photos on request.
- **Intent (why):** Evidence without stopping work.
- **Context:** Photo storage rules (up to 20 per unit, no location data, locked on send).
- **Actors:** Technician.
- **Behavior description:** The camera view is live on screen. "Take a photo" or "photo of the filter" keeps a frame, attaches it to the current unit and suggests a caption from what was said. Frames not kept are discarded.
- **Inputs and outputs:** In: camera frames, voice command. Out: a kept photo with a suggested caption.
- **Data/entities involved (conceptual):** Photo: unit, caption, kept time.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 4, 6.
- **Validations:** 20-per-unit limit; image type and size.
- **User flow (step by step):** 1. Say "photo". 2. Hear "got it". 3. See thumbnail. 4. Edit caption later.
- **Edge cases and errors:** Limit reached: say so. Camera dark or blurred: ask to try again.
- **Impact on existing functionality:** Reuses photo upload.
- **Acceptance criteria (Given/When/Then):**
  - Given an active session with camera, When the technician says "photo", Then one photo is kept on the current unit.
  - Given 20 photos, When another is requested, Then the assistant says the limit is reached.
- **Definition of done:** Photos kept by voice appear in the draft with captions.
- **Dependencies:** Specs 01–03.
- **Out of scope for this specification:** Reading the nameplate.

### Spec 05 — Nameplate and unit matching

- **Phase:** 2
- **Objective (what):** The assistant reads a nameplate photo and proposes the unit's make, model and serial.
- **Intent (why):** Fewer typed serials, fewer mistakes.
- **Context:** Existing units; the capture PRD's Spec 04.
- **Actors:** Technician.
- **Behavior description:** On "read the nameplate", it reads the text, proposes values, reads them back, and asks to confirm. A match to an existing unit is offered; otherwise a new unit is proposed.
- **Inputs and outputs:** In: nameplate photo. Out: proposed make, model, serial, matched unit.
- **Data/entities involved (conceptual):** Unit: make, model, serial.
- **States and transitions:** proposed → confirmed.
- **Business rules:** Rules 1, 2. Never apply without confirmation.
- **Validations:** Unreadable fields are left empty, not guessed.
- **User flow (step by step):** 1. Aim at nameplate. 2. "Read the nameplate." 3. Hear values. 4. Confirm or correct.
- **Edge cases and errors:** Glare or worn plate: ask for another photo; offer typing.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a clear nameplate, When read, Then values are proposed and read back before use.
  - Given an unreadable field, When read, Then it is left empty and the assistant says so.
- **Definition of done:** Confirmed values land on the unit.
- **Dependencies:** Spec 04.
- **Out of scope for this specification:** Reading gauges.

### Spec 06 — Wake phrase

- **Phase:** 3
- **Objective (what):** Start a session by saying a phrase while the app is open.
- **Intent (why):** Hands-free start with gloves on.
- **Context:** Browser limits: works with the page open and the screen on.
- **Actors:** Technician.
- **Behavior description:** An option, off by default, makes the app listen on the device for the phrase. Nothing leaves the device until it is heard. On hearing it, the session starts as by tap.
- **Inputs and outputs:** In: phrase. Out: a started session.
- **Data/entities involved (conceptual):** A per-device setting.
- **States and transitions:** off, waiting, active.
- **Business rules:** Rule 7.
- **Validations:** Notice accepted; microphone granted.
- **User flow (step by step):** 1. Turn on. 2. Say phrase. 3. Session starts.
- **Edge cases and errors:** False trigger: the session starts visibly, and End stops it. Screen locks: waiting stops; the app says so.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given the option is off, When the phrase is said, Then nothing happens.
  - Given the option is on and the screen is on, When the phrase is said, Then a session starts with the indicator.
- **Definition of done:** Reliable start in a quiet and a noisy test.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** Locked-phone listening.

### Spec 07 — Daily allowance and fallback

- **Phase:** 3
- **Objective (what):** A daily limit on assistant minutes, and a safe fallback.
- **Intent (why):** Cost control and no dead ends.
- **Context:** The existing per-member "Tidy my words" allowance of 30 per day.
- **Actors:** Technician, owner/admin.
- **Behavior description:** Each member has daily minutes. Near the limit the assistant says so; at the limit it wraps up, saves the draft and points to the form editor.
- **Inputs and outputs:** In: usage. Out: remaining minutes, a wrap-up.
- **Data/entities involved (conceptual):** Daily usage per member.
- **States and transitions:** within limit → near → used up.
- **Business rules:** Rule 8. The limit value is a product decision to confirm before build.
- **Validations:** Atomic count; fails closed.
- **User flow (step by step):** 1. Use. 2. Warning. 3. Wrap-up.
- **Edge cases and errors:** Service failure: no minutes charged for the failed part.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given the limit is reached, When the technician continues, Then the assistant wraps up and the draft is saved.
- **Definition of done:** Limit enforced across devices.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** Billing.

### Spec 08 — Interruptions and resume

- **Phase:** 3
- **Objective (what):** Lose nothing when the connection or screen drops.
- **Intent (why):** Roofs and basements have bad signal.
- **Context:** Existing offline drafts.
- **Actors:** Technician.
- **Behavior description:** What was heard and kept so far is saved to the draft. After a drop, the technician can resume or finish in the editor.
- **Inputs and outputs:** In: a drop. Out: a saved partial draft marked interrupted.
- **Data/entities involved (conceptual):** Session state.
- **States and transitions:** active → interrupted → resumed/ended.
- **Business rules:** Rule 4.
- **Validations:** Not applicable.
- **User flow (step by step):** 1. Drop. 2. Return. 3. Resume or finish.
- **Edge cases and errors:** Long gap: start a new session on the same draft.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a dropped connection, When the technician returns, Then earlier proposals and photos are still in the draft.
- **Definition of done:** Verified with airplane mode during a session.
- **Dependencies:** Specs 01–03.
- **Out of scope for this specification:** Full offline AI.

## 14. Recommended implementation order

1. Spec 01 — start and indicator.
2. Spec 02 — conversation.
3. Spec 03 — builds the draft. This is the first usable version.
4. Spec 04, 05 — camera and nameplate.
5. Spec 07 — allowance, before wider use, so cost is capped.
6. Spec 08 — interruptions.
7. Spec 06 — wake phrase, last because it is the least reliable on a phone.

This order gives a talking assistant that writes a draft first, adds eyes next, and keeps the hardest part (hands-free wake phrase) for the end.
