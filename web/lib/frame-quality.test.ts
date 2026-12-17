import { describe, expect, test } from "vitest";
import { frameQuality } from "./frame-quality";

const frame = (width: number, height: number, pixel: (x: number, y: number) => number) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const value = pixel(x, y);
    data.set([value, value, value, 255], (y * width + x) * 4);
  }
  return data;
};

describe("frameQuality (SP-15)", () => {
  test("sharp text-like edges pass; a flat or dark frame does not", () => {
    const sharp = frameQuality(frame(40, 40, (x, y) => ((x >> 1) + (y >> 2)) % 2 === 0 ? 30 : 220), 40, 40);
    expect(sharp.isUsable).toBe(true);
    expect(frameQuality(frame(40, 40, () => 128), 40, 40)).toMatchObject({ sharpness: 0, isUsable: false });
    expect(frameQuality(frame(40, 40, (x) => (x % 2 === 0 ? 0 : 20)), 40, 40).isUsable).toBe(false);
  });

  test("a soft gradient (out of focus) is too blurry", () => {
    expect(frameQuality(frame(40, 40, (x) => 60 + x * 3), 40, 40).isUsable).toBe(false);
  });

  test("a frame too small or short of data is not usable", () => {
    expect(frameQuality(new Uint8ClampedArray(8), 2, 1).isUsable).toBe(false);
  });
});
