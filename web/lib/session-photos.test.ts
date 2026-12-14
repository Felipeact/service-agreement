import { describe, expect, test } from "vitest";
import { planUploads, type SessionPhoto } from "./session-photos";

const photo = (id: string, unit: number): SessionPhoto => ({ id, unit, blob: new Blob(["x"]), takenAt: 1 });

describe("planUploads", () => {
  test("puts each photo on its unit, in order", () => {
    const plan = planUploads([photo("a", 0), photo("b", 1), photo("c", 0)], ["u1", "u2"], () => 0, 20);
    expect(plan.map((item) => [item.photo.id, item.unitId])).toEqual([["a", "u1"], ["b", "u2"], ["c", "u1"]]);
  });

  test("leaves a photo waiting when its unit is not saved yet or is full", () => {
    const plan = planUploads([photo("a", 0), photo("b", 1), photo("c", 0)], ["u1", null], (id) => (id === "u1" ? 19 : 0), 20);
    expect(plan.map((item) => item.photo.id)).toEqual(["a"]);
  });
});
