import { describe, expect, test } from "vitest";
import { MAX_EDGE, fitWithin } from "./reencode-image";

describe("fitWithin", () => {
  test("keeps a small image as it is", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(MAX_EDGE, 10)).toEqual({ width: MAX_EDGE, height: 10 });
  });

  test("scales the longer edge down to the limit and keeps the proportions", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1500, height: 2000 });
  });

  test("never returns a zero side", () => {
    expect(fitWithin(100000, 1).height).toBe(1);
  });
});
