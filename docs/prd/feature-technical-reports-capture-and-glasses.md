# PRD — Technical Reports: capture sessions and smart glasses

> Type: Feature PRD · Date: 2026-12-12
> **Status:** Awaiting implementation
>
> <!-- Possible values: "Awaiting implementation" | "Implemented". Update to "Implemented" when all specifications are complete. -->

## 1. Overview

A **capture session** lets a technician work hands-free while the AI watches and listens, and then turns what it saw and heard into proposals for the report. The first version uses the phone's own camera and microphone. A later phase adds **smart glasses** as another source of the same photos and voice, so the technician does not have to hold a phone.

The AI only proposes. It never ticks a checklist item, invents a reading, or saves anything; the technician reviews each proposal and accepts or ignores it. This builds on the Technical Reports module (see `docs/prd/feature-technical-reports.md`), which already has drafts, dictation, "Tidy my words", offline drafts, and the retention rule. Photo upload and storage are specified there (Spec 15) and are a dependency here.

## 2. Problem it solves

On a roof or in a mechanical room a technician has gloves on, a flashlight in one hand, and a tool in the other. Taking photos, naming them, typing notes and filling a checklist means stopping the work, often several times, and reconstructing it later from memory. Reports end up late, thin, or written in the truck.

## 3. Target audience

- **Technicians** of trade contractors (heating and cooling, plumbing, electrical, refrigeration) using the Technical Reports module.
- **Office staff, owners and admins**, who receive better-evidenced reports.
- Not for: consumers, or contractors without the Technical Reports module.

## 4. Objective of the current scope

Let a technician record a job hands-free and review, in one short pass afterwards, a draft of photos with captions, notes, and suggested checklist answers, with the phone first and glasses added only where a device really allows it.

## 5. Features

**Essential:**

- A capture session on the phone: start, record photos and spoken notes during the work, end.
- A review screen after the session where every AI proposal is accepted, edited or dismissed.
- Photos sorted to units, with a caption suggested from what was said.
- Checklist and nameplate proposals, never applied without a tap.
- Clear signs to the technician and to people nearby that the camera or microphone is on.

**Desirable (in this scope, after the phone version works in the field):**

- Glasses as a second source for the same session on the devices that allow it.
- A standby mode: the session listens for the technician's wake phrase instead of recording constantly.

## 6. Out of scope

- Turning a deficiency into a draft quote. It has its own PRD, because it touches prices and the quoting module.
- Live video streaming, or recording and storing continuous video.
- Face recognition, or identifying people in any frame.
- AI that decides pass or fail on a reading, or reads gauges and measurements.
- Showing information on a glasses display (heads-up guidance). Only capture is in scope.
- Glasses that have no camera.
- Building or selling hardware.
- Any glasses platform that does not allow third-party apps to ship to the public.

## 7. Business rules

- Rule 1: The AI proposes and the technician decides. A proposal never changes the report until it is accepted.
- Rule 2: No continuous recording is kept. A session stores only the photos the technician keeps and the transcript text; raw audio is discarded after transcription, and frames the technician does not keep are discarded.
- Rule 3: The capture is visibly on. The phone shows a recording indicator the whole time; glasses use their own indicator light, and the app does not hide or disable it.
- Rule 4: The technician is told to get the site contact's agreement before capturing where people are present; a short notice is shown before the first session on each device and can be reopened.
- Rule 5: No face recognition and no identification of people.
- Rule 6: Photos follow the Technical Reports rules: private storage, location data removed, up to 20 per unit, locked once the report is sent.
- Rule 7: A technician sees no prices in any proposal.
- Rule 8: A capture session belongs to one draft report and one author, and ends when the draft is sent or the technician closes it.
- Rule 9: Glasses are supported only where the manufacturer's rules allow a third-party app to be used by customers. A preview-only platform is not offered to customers.
- Rule 10: Everything the AI saw or heard goes only to the AI services already approved for the module, and only for the session.

## 8. Main flows

### Flow 1 — Hands-free session on the phone

1. The technician opens a draft report and taps Start capture.
2. The first time, they read the short notice about recording near people and tap Continue.
3. The phone shows that it is capturing; the technician mounts it or keeps it close.
4. During the work they say "photo" or tap once to keep a photo, and speak short notes ("filters replaced on unit 3, belt cracked").
5. They tap End capture.
6. The review screen lists the photos and the proposals: captions, checklist answers, a nameplate reading, a description draft.
7. They accept, edit or dismiss each one and save the draft.

### Flow 2 — Same session with glasses

1. The technician pairs supported glasses once with the phone app.
2. They tap Start capture; photos and voice come from the glasses while the phone app does the work.
3. At the end, the review is the same as Flow 1.

### Flow 3 — Capture interrupted

1. The connection drops or the glasses disconnect mid-session.
2. The session keeps what it already has on the phone and tells the technician.
3. When the connection returns, the session finishes and the review opens; nothing is lost.

## 9. Acceptance criteria

- The technician can start and end a capture session on a draft report and review proposals afterwards.
- Nothing proposed by the AI appears in the report until the technician accepts it.
- When the session ends, no raw audio and no unkept frame remains stored.
- The indicator is shown during the whole session.
- A photo kept in a session has no location data and is attached to a unit of the report.
- A report that was sent cannot start or continue a session.
- Where a glasses platform does not allow customer use, the option does not appear.

## 10. Stack

The existing Service Pacts stack: Next.js and TypeScript on the web, Supabase for data, private storage and row-level security, the Anthropic API for the AI, AssemblyAI for speech to text, and Vitest. New needs: the phone's camera and microphone from the browser; a way to receive camera and microphone from glasses, which requires a native companion app on the phone for any glasses platform. That companion is a separate delivery decision for the owner.

## 11. Stack rationale

The phone-first version is a web feature that reuses everything the module already has. Glasses do not run web pages; the manufacturers' kits deliver camera and microphone to a native phone app, so the glasses phase needs a thin native app and a separate release process. Doing the phone version first proves the value and the review experience before taking on a native app.

Research on 2026-12-12 (details in `CONTEXT.md`): Meta's Wearables Device Access Toolkit gives a phone app the glasses' camera and microphone but is a developer preview that cannot yet ship to the public; RealWear headsets are standard Android devices with a camera and voice control and are used in trades; Vuzix Z100 and Even Realities glasses have no camera; XREAL access is limited; Rokid is unconfirmed.

## 12. Delivery phases

### Phase 1 — Phone capture

Objective: prove the hands-free session and the review with the phone alone.

- Spec 01 — Capture session on the phone
- Spec 02 — Review and accept proposals
- Spec 03 — Photo to unit and caption suggestions
- Spec 04 — Checklist and nameplate proposals

### Phase 2 — Safety and consent

Objective: make capture safe to use near people.

- Spec 05 — Recording indicator and first-use notice
- Spec 06 — What a session keeps and discards

### Phase 3 — Glasses

Objective: the same session from a supported headset.

- Spec 07 — Glasses as a capture source
- Spec 08 — Standby and wake phrase

## 13. Detailed functional specifications

> Each specification is self-contained. Dependencies named below include the Technical Reports PRD.

### Spec 01 — Capture session on the phone

- **Phase:** 1
- **Objective (what):** Start and end a capture session on a draft report, collecting kept photos and spoken notes.
- **Intent (why):** The technician's hands are busy; capturing as they work removes the stop-and-write cycle.
- **Context:** Technical Reports drafts, dictation (transcription of a spoken note), photos attached to units, offline drafts. Not built.
- **Actors:** The author of the draft.
- **Behavior description:** A Start capture button on a draft report opens a session. The phone's camera and microphone are requested. During the session the technician keeps a photo with one tap or the word "photo", and speaks notes that are transcribed. Ending the session stops the camera and microphone and opens the review.
- **Inputs and outputs:** In: camera frames the technician keeps, spoken audio. Out: kept photos and transcript text, handed to the review.
- **Data/entities involved (conceptual):** capture session: draft report, author, start, end, status; kept photo; note text with time.
- **States and transitions:** started → ended → reviewed; or started → interrupted → ended.
- **Business rules:** Rules 2, 3, 6, 8.
- **Validations:** The report is a draft owned by the author; the module is on; permissions for camera and microphone were granted.
- **User flow (step by step):** 1. Tap Start capture. 2. Work, keeping photos and speaking notes. 3. Tap End capture.
- **Edge cases and errors:** Permission denied: explain how to allow it or continue by typing; no connection: keep photos and audio on the phone and transcribe later; battery or storage low: warn and end cleanly; more than 20 photos on a unit: warn and ask which to keep.
- **Impact on existing functionality:** A button on the draft editor.
- **Acceptance criteria (Given/When/Then):**
  - Given a sent report, When opened, Then Start capture is not offered.
  - Given a session, When the technician says "photo", Then one photo is kept.
  - Given no connection, When the session ends, Then photos and notes are kept and processed when the connection returns.
- **Definition of done:** Tests for the session states and an on-device pass at phone sizes with touch.
- **Dependencies:** Technical Reports Specs 05, 15 and 17.
- **Out of scope for this specification:** Video; glasses (Spec 07).

### Spec 02 — Review and accept proposals

- **Phase:** 1
- **Objective (what):** One review screen listing everything the AI proposes, each accepted, edited or dismissed.
- **Intent (why):** Keeps the technician in control and makes the AI's work checkable at a glance.
- **Context:** The editor, "Tidy my words", dictation. Not built.
- **Actors:** The author.
- **Behavior description:** After a session, the review shows the kept photos and the proposals as a list. Each proposal states what the AI heard or saw as its source. Accepting applies it to the draft; editing applies the edited value; dismissing discards it. Nothing is applied on leaving the screen.
- **Inputs and outputs:** In: proposals and the draft. Out: the updated draft.
- **Data/entities involved (conceptual):** proposal: kind, target (a unit, a checklist item, the description), proposed value, source quote or photo, outcome.
- **States and transitions:** proposed → accepted, edited or dismissed.
- **Business rules:** Rules 1, 7.
- **Validations:** A proposal can only point to something that exists in the draft.
- **User flow (step by step):** 1. Open the review. 2. Go through each proposal. 3. Save the draft.
- **Edge cases and errors:** The draft changed meanwhile: proposals that no longer apply are marked stale; the AI is unavailable: the photos and the transcript still show and the proposals are skipped.
- **Impact on existing functionality:** The editor accepts values from the review.
- **Acceptance criteria (Given/When/Then):**
  - Given proposals, When the technician leaves without choosing, Then the draft is unchanged.
  - Given an accepted checklist proposal, When saved, Then the item shows that answer.
- **Definition of done:** Tests proving nothing applies without a tap.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** Suggesting a quote.

### Spec 03 — Photo to unit and caption suggestions

- **Phase:** 1
- **Objective (what):** Propose which unit each photo belongs to and a short caption from what was said.
- **Intent (why):** Photos without a unit or caption are hard to use later.
- **Context:** Units on the draft, transcript with times. Not built.
- **Actors:** The author.
- **Behavior description:** For each kept photo the AI proposes a unit (by tag, from what was said around the time of the photo, or from a nameplate in the frame) and a caption of up to one sentence that uses only the words said or visible text. If unsure, it proposes nothing and the photo stays unassigned for the technician.
- **Inputs and outputs:** In: photo, nearby transcript, the units. Out: a proposed unit and caption.
- **Data/entities involved (conceptual):** photo, unit, caption.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 1, 5.
- **Validations:** The proposed unit exists; captions are at most 200 characters.
- **User flow (step by step):** Part of the review (Spec 02).
- **Edge cases and errors:** A photo with no speech around it: unassigned; two units mentioned: no proposal.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given "unit 3 filters" said at the time of a photo, When proposing, Then unit 3 is proposed.
  - Given no speech, When proposing, Then the photo is unassigned.
- **Definition of done:** Tests on assignment and on the empty case.
- **Dependencies:** Specs 01, 02.
- **Out of scope for this specification:** Identifying people or reading anything beyond visible text.

### Spec 04 — Checklist and nameplate proposals

- **Phase:** 1
- **Objective (what):** Propose checklist answers from what was said, and model and serial from a nameplate photo.
- **Intent (why):** Fewer taps and fewer typing errors, with the evidence shown.
- **Context:** Checklist items on the draft, Technical Reports Spec 18. Not built.
- **Actors:** The author.
- **Behavior description:** For each unanswered checklist item the AI proposes an answer only when the technician clearly said it, and shows the quote. A nameplate photo yields a proposed model and serial when the text is readable. Anything unclear gets no proposal.
- **Inputs and outputs:** In: transcript, nameplate photo, checklist. Out: proposals with sources.
- **Data/entities involved (conceptual):** checklist item, proposed result, source quote; unit model and serial.
- **States and transitions:** Not applicable.
- **Business rules:** Rules 1, 5. The AI never invents a reading.
- **Validations:** A proposal points to an existing unanswered item; a serial is proposed only if it appears in the photo.
- **User flow (step by step):** Part of the review (Spec 02).
- **Edge cases and errors:** Contradictory statements: no proposal; blurry nameplate: no proposal and a hint to retake.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given "filters replaced" said, When proposing, Then the filter item is proposed as done with that quote.
  - Given an unreadable nameplate, When proposing, Then no model or serial is proposed.
- **Definition of done:** Tests that nothing is proposed without a source.
- **Dependencies:** Specs 01, 02; Technical Reports Spec 15.
- **Out of scope for this specification:** Reading gauges or measurements.

### Spec 05 — Recording indicator and first-use notice

- **Phase:** 2
- **Objective (what):** A clear indicator while capturing and a short notice before the first session.
- **Intent (why):** People nearby must be able to tell the technician is capturing, and the technician must know their duty to ask.
- **Context:** The editor. Not built.
- **Actors:** The technician; people nearby.
- **Behavior description:** While a session runs, the screen shows a persistent recording indicator and the phone's own camera and microphone indicators stay on. Before the first session on a device, a notice explains that people on site should agree to being recorded. Continuing is required; the notice can be reopened.
- **Inputs and outputs:** In: session state. Out: indicator and notice.
- **Data/entities involved (conceptual):** notice acknowledged: person, device, time.
- **States and transitions:** notice not shown → acknowledged.
- **Business rules:** Rules 3, 4.
- **Validations:** None beyond acknowledgement.
- **User flow (step by step):** 1. First Start capture shows the notice. 2. Continue. 3. The indicator shows during the session.
- **Edge cases and errors:** The indicator cannot be hidden by the app; the notice is shown again after a policy change.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given a first session, When started, Then the notice appears and must be acknowledged.
  - Given a running session, When viewed, Then the indicator is visible.
- **Definition of done:** Tests and a visual check.
- **Dependencies:** Spec 01.
- **Out of scope for this specification:** Legal text beyond a short notice (owner to review).

### Spec 06 — What a session keeps and discards

- **Phase:** 2
- **Objective (what):** Define and enforce what a session stores.
- **Intent (why):** Privacy and cost: keep what the report needs and nothing else.
- **Context:** Retention rules in the Technical Reports PRD. Not built.
- **Actors:** The system.
- **Behavior description:** After transcription, the raw audio is deleted. Frames that were not kept are never stored. Kept photos follow the photo rules. The transcript is kept as text on the session until the report is sent and then follows the report's retention. The AI services receive the session's content only for that session and are asked not to keep it.
- **Inputs and outputs:** In: the session. Out: kept photos and text; deleted audio.
- **Data/entities involved (conceptual):** transcript text; kept photos.
- **States and transitions:** audio present → audio deleted.
- **Business rules:** Rules 2, 6, 10.
- **Validations:** Deletion is confirmed before the session is marked reviewed.
- **User flow (step by step):** Not a screen.
- **Edge cases and errors:** Deletion fails: the session is retried and flagged; the technician discards the session: everything from it is removed.
- **Impact on existing functionality:** Retention redaction also covers session transcripts.
- **Acceptance criteria (Given/When/Then):**
  - Given a reviewed session, When checked, Then no audio remains.
  - Given a discarded session, When checked, Then no photo or text from it remains.
- **Definition of done:** Tests on deletion paths.
- **Dependencies:** Specs 01, 02.
- **Out of scope for this specification:** Long-term video archives.

### Spec 07 — Glasses as a capture source

- **Phase:** 3
- **Objective (what):** Use supported glasses for the camera and microphone of a capture session.
- **Intent (why):** The technician does not have to hold or mount a phone.
- **Context (updated 2026-12-16):** Two ways in. **Step 1, built (web, SP-5):** any Bluetooth glasses (Ray-Ban Meta, Oakley Meta, Android XR audio glasses) pair with the phone as a headset, so the Field Reports app uses them for the assistant's microphone and voice with the phone in a pocket, and photos taken with the glasses' button reach the report from the phone's library (the Meta AI app saves them there). No native app. **Step 2, started 2026-12-18 (SP-6, owner said go on 2026-12-17; web bridge built, native apps not yet, see [bridge.md](../companion/bridge.md)):** a native companion app reading the glasses' camera and microphone directly through Meta's Wearables Device Access Toolkit (DAT); only if technicians use step 1. **Changes on 2026-12-10:** Meta opened app review for DAT and web apps, so an app built on it can now ship to customers (before, preview only); Android XR audio glasses launched, sold in the US and South Korea only. RealWear stays a standard Android headset.
- **Actors:** The author.
- **Behavior description:** A supported pair of glasses is paired once with the phone app. Starting a capture uses the glasses' camera and microphone, and the rest of the session, review and rules are identical to the phone version. A device is offered only when its manufacturer allows customer use.
- **Inputs and outputs:** In: frames and audio from the glasses. Out: the same kept photos and transcript as Spec 01.
- **Data/entities involved (conceptual):** paired device: person, kind, name; session source.
- **States and transitions:** unpaired → paired → connected → disconnected.
- **Business rules:** Rules 3, 9; all others as the phone version.
- **Validations:** The device kind is on the supported list; the technician granted the manufacturer's permission.
- **User flow (step by step):** 1. Pair once. 2. Start capture. 3. Review as usual.
- **Edge cases and errors:** Disconnect mid-session: Flow 3; unsupported device: not offered; the manufacturer changes its rules: the option is switched off by the owner without a release.
- **Impact on existing functionality:** Step 1: a microphone picker, the screen kept on, and a "From your glasses" photo import in the web app, behind a provider-neutral `CaptureSource` port ([capture-source.ts](../../web/domain/technical-reports/capture-source.ts)). Step 2: a native companion app that plugs into the same port.
- **Acceptance criteria (Given/When/Then):**
  - Given a preview-only platform, When the app lists devices, Then it is not offered to customers.
  - Given paired glasses, When a session runs, Then kept photos come from the glasses.
- **Definition of done:** A field test with a real device of each supported kind; owner decision on the native app first. Step 1 also needs a try on a real phone with Bluetooth glasses (sound quality at 16 kHz, interrupting Pacts while it speaks, the screen staying on).
- **Dependencies:** Specs 01 to 06; owner decision on the native companion and on which devices to support.
- **Out of scope for this specification:** Showing anything on the glasses display.

### Spec 08 — Standby and wake phrase

- **Phase:** 3
- **Objective (what):** The session listens for a wake phrase and keeps a photo or a note only after it.
- **Intent (why):** Avoids capturing the whole visit while still being hands-free.
- **Context:** Speech services already in use. Not built.
- **Actors:** The author.
- **Behavior description:** In standby, the app listens only for the wake phrase on the device; nothing leaves the device before it is heard. After the phrase, the next photo or spoken note is kept, then the session returns to standby. Standby is visibly on.
- **Inputs and outputs:** In: audio on the device. Out: kept photo or note after the phrase.
- **Data/entities involved (conceptual):** wake phrase setting per person.
- **States and transitions:** standby → capturing one item → standby.
- **Business rules:** Rules 2, 3, 10.
- **Validations:** The phrase is at least two words.
- **User flow (step by step):** 1. Turn on standby. 2. Say the phrase. 3. Say the note or take the photo.
- **Edge cases and errors:** False triggers: the item can be discarded in the review; noisy site: fall back to a tap.
- **Impact on existing functionality:** None.
- **Acceptance criteria (Given/When/Then):**
  - Given standby, When no phrase is heard, Then no audio leaves the device.
  - Given the phrase, When a note is spoken, Then that note alone is kept.
- **Definition of done:** A field test on a noisy site.
- **Dependencies:** Specs 01, 05, 06.
- **Out of scope for this specification:** Custom voice training.

## 14. Recommended implementation order

1. Specs 01 and 02: a capture session and the review, because everything else hangs from them.
2. Specs 05 and 06: safety and storage rules before the AI looks at anything.
3. Specs 03 and 04: the proposals, which need the session, the review and the photo storage.
4. Spec 07: glasses only after the phone version works in the field and the owner has decided on a native companion and a supported device list.
5. Spec 08: standby last, once capture is trusted.

This order proves the value and the privacy rules on the phone before taking on a native app and a platform that is still preview-only.
