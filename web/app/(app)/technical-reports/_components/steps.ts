/** The five steps of the report editor, and which form fields each one owns. Pure, so it is tested without a browser. */

export const STEPS = [
  { id: "job", label: "Job", title: "Client and job" },
  { id: "units", label: "Units", title: "Units you worked on" },
  { id: "findings", label: "Work", title: "What you found and did" },
  { id: "checks", label: "Checks", title: "Checklists and photos" },
  { id: "review", label: "Review", title: "Review and save" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];
export const LAST_STEP = STEPS.length - 1;

/** The form field names to validate before leaving a step. The review step has none: it only reads. */
export function stepFields(index: number, unitCount: number): string[] {
  const units = Array.from({ length: unitCount }, (_, unit) => unit);
  switch (STEPS[index]?.id) {
    case "job":
      return ["kind", "workDate", "clientName", "clientEmail", "siteAddress", "authorName"];
    case "units":
      return units.flatMap((unit) => [`units.${unit}.type`, `units.${unit}.tag`, `units.${unit}.model`, `units.${unit}.serial`]);
    case "checks":
      return units.map((unit) => `units.${unit}.items`);
    case "findings":
      return ["summary", "description", "recommended"];
    default:
      return [];
  }
}

/** The step a field belongs to, so a failed save can bring the technician to the field that needs fixing. */
export function stepForField(name: string): number {
  if (/^units\.\d+\.items(\.|$)/.test(name)) return 3;
  if (name === "units" || name.startsWith("units.")) return 1;
  if (name === "summary" || name === "description" || name === "recommended") return 2;
  return 0;
}

/** The earliest step that has an error, or null when no field has one. */
export function firstStepWithError(fieldNames: string[]): number | null {
  if (fieldNames.length === 0) return null;
  return Math.min(...fieldNames.map(stepForField));
}

export function clampStep(index: number): number {
  return Math.max(0, Math.min(LAST_STEP, index));
}

/** The dotted paths of every field that has a message, from a react-hook-form error tree. */
export function errorPaths(errors: unknown, prefix = ""): string[] {
  if (errors === null || typeof errors !== "object") return [];
  const record = errors as Record<string, unknown>;
  if (typeof record.message === "string" && prefix !== "") return [prefix];
  return Object.entries(record)
    .filter(([key]) => key !== "ref" && key !== "type")
    .flatMap(([key, value]) => errorPaths(value, prefix === "" ? key : `${prefix}.${key}`));
}
