import type { SaveReportPayload } from "../_actions/save-report";
import type { EditorValues } from "./report-editor";
import { toPayload } from "./state";

/** The type a unit gets while the conversation has only its tag: the save needs one, and the technician changes it in the editor. */
export const UNIT_TYPE_TO_CONFIRM = "Unit";

/**
 * What a conversation saves as a draft report (SP-10): the assistant's draft laid over the blank report, once it knows the client.
 * Before that there is nothing a report can be filed under, so it stays on the phone only (null). A unit with no type yet gets a
 * placeholder and a check with no wording is left out, so a half-heard unit never stops the draft from saving.
 */
export function conversationPayload(values: EditorValues): SaveReportPayload | null {
  if (values.clientName.trim() === "") return null;
  const payload = toPayload(values);
  return {
    ...payload,
    units: payload.units.map((unit) => ({
      ...unit,
      type: unit.type.trim() === "" ? UNIT_TYPE_TO_CONFIRM : unit.type,
      items: unit.items.filter((item) => item.description.trim() !== ""),
    })),
  };
}
