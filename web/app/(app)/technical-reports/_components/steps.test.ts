import { describe, expect, it } from "vitest";
import { LAST_STEP, errorPaths, STEPS, clampStep, firstStepWithError, stepFields, stepForField } from "./steps";

describe("report editor steps", () => {
  it("has five steps, the last one a review", () => {
    expect(STEPS).toHaveLength(5);
    expect(STEPS[LAST_STEP]?.id).toBe("review");
  });

  it("validates the job fields on the first step and nothing on the review", () => {
    expect(stepFields(0, 3)).toContain("clientName");
    expect(stepFields(LAST_STEP, 3)).toEqual([]);
  });

  it("validates each unit's type on the units step and each checklist on the checks step", () => {
    expect(stepFields(1, 2)).toContain("units.1.type");
    expect(stepFields(3, 2)).toEqual(["units.0.items", "units.1.items"]);
    expect(stepFields(3, 0)).toEqual([]);
  });

  it("maps an error to the step that shows its field", () => {
    expect(stepForField("clientName")).toBe(0);
    expect(stepForField("units.0.type")).toBe(1);
    expect(stepForField("units")).toBe(1);
    expect(stepForField("units.2.items.1.description")).toBe(3);
    expect(stepForField("units.2.items")).toBe(3);
    expect(stepForField("description")).toBe(2);
  });

  it("brings the technician to the earliest step with an error", () => {
    expect(firstStepWithError([])).toBeNull();
    expect(firstStepWithError(["description", "units.0.type"])).toBe(1);
  });

  it("lists the paths of the fields that have an error", () => {
    const errors = { clientName: { message: "x", type: "required" }, units: [undefined, { items: [{ description: { message: "y" } }] }] };
    expect(errorPaths(errors).sort()).toEqual(["clientName", "units.1.items.0.description"]);
    expect(errorPaths({})).toEqual([]);
  });

  it("keeps the step inside the range", () => {
    expect(clampStep(-1)).toBe(0);
    expect(clampStep(9)).toBe(LAST_STEP);
    expect(clampStep(2)).toBe(2);
  });
});
