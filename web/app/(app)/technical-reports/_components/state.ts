import type { ReportRecord } from "@/application/ports";
import type { EditorValues } from "./report-editor";
import type { SaveReportPayload } from "../_actions/save-report";

/** The name a technician is shown by default: the part of their email before the @, which they can change in the form. */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  return local.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()).trim();
}

export function blankValues(email: string): EditorValues {
  return {
    kind: "preventive_maintenance", workDate: new Date().toISOString().slice(0, 10), clientName: "", siteAddress: "", clientEmail: "",
    authorName: nameFromEmail(email), customerId: null, siteId: null, agreementId: null, summary: "", description: "", recommended: "", units: [],
  };
}

export function valuesFromReport(report: ReportRecord): EditorValues {
  return {
    kind: report.kind, workDate: report.workDate, clientName: report.clientName, siteAddress: report.siteAddress ?? "", clientEmail: report.clientEmail ?? "",
    authorName: report.technicianName, customerId: report.customerId, siteId: report.siteId, agreementId: report.agreementId, summary: report.summary, description: report.description, recommended: report.recommendedWork.join("\n"),
    units: report.units.map((unit) => ({
      id: unit.id ?? null, tag: unit.tag ?? "", type: unit.type, model: unit.model ?? "", serial: unit.serial ?? "", assetId: unit.assetId,
      items: unit.items.map((item) => ({ description: item.description, result: item.result, note: item.note ?? "" })),
    })),
  };
}

const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

/** The form's text fields as the save action takes them: empty text becomes null, recommended work one line each. */
export function toPayload(values: EditorValues): SaveReportPayload {
  return {
    kind: values.kind,
    workDate: values.workDate,
    clientName: values.clientName,
    siteAddress: orNull(values.siteAddress),
    clientEmail: orNull(values.clientEmail),
    summary: values.summary,
    description: values.description,
    recommendedWork: values.recommended.split("\n").map((line) => line.trim()).filter((line) => line !== ""),
    authorName: values.authorName,
    customerId: values.customerId || null,
    siteId: values.siteId || null,
    agreementId: values.agreementId || null,
    units: values.units.map((unit) => ({
      id: unit.id ?? null, tag: orNull(unit.tag), type: unit.type, model: orNull(unit.model), serial: orNull(unit.serial), assetId: unit.assetId,
      items: unit.items.map((item) => ({ description: item.description, result: item.result, note: orNull(item.note) })),
    })),
  };
}
