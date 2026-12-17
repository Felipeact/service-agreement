import { describe, expect, it } from "vitest";
import { UNIT_TYPE_TO_CONFIRM, conversationPayload } from "./conversation-draft";
import { blankValues } from "./state";
import type { EditorValues } from "./report-editor";

const blank = blankValues("jordan.mills@northline.test");
const values = (change: Partial<EditorValues>): EditorValues => ({ ...blank, ...change });

describe("conversationPayload (SP-10: a started conversation saves as a draft)", () => {
  it("waits for the client's name: before that the conversation stays on the phone", () => {
    expect(conversationPayload(values({ clientName: "" }))).toBeNull();
    expect(conversationPayload(values({ clientName: "   " }))).toBeNull();
  });

  it("saves what was said under the technician's name, with empty fields as null", () => {
    const payload = conversationPayload(values({ clientName: "Harbour View Dental", siteAddress: "", summary: "Capacitor replaced", recommended: "Replace belt\n\nCheck economizer" }));
    expect(payload).toMatchObject({ clientName: "Harbour View Dental", siteAddress: null, summary: "Capacitor replaced", authorName: "Jordan Mills", recommendedWork: ["Replace belt", "Check economizer"] });
  });

  it("a unit heard only by its tag gets a type to confirm, and a check with no words is left out", () => {
    const payload = conversationPayload(values({
      clientName: "Harbour View Dental",
      units: [{ tag: "RTU-2", type: "", model: "", serial: "", assetId: null, items: [{ description: "Clean coil", result: "done", note: "" }, { description: " ", result: null, note: "" }] }],
    }));
    expect(payload?.units).toEqual([{ id: null, tag: "RTU-2", type: UNIT_TYPE_TO_CONFIRM, model: null, serial: null, assetId: null, items: [{ description: "Clean coil", result: "done", note: null }] }]);
  });
});
