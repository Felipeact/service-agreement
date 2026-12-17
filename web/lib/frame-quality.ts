/**
 * Whether a camera still is worth sending to be read (SP-15): bright enough and sharp enough. Measured on the phone, on a small grey
 * copy, so dark or blurry frames never cost a call to the AI. Sharpness is the variance of the Laplacian, a standard focus measure.
 */
export type FrameQuality = { brightness: number; sharpness: number; isUsable: boolean };

/** Below this mean brightness (0 to 255) the frame is too dark; above the top one it is washed out. */
export const MIN_BRIGHTNESS = 40;
export const MAX_BRIGHTNESS = 235;
/** Below this Laplacian variance the frame is too blurry to read small print. Tuned on a 160 px wide copy. */
export const MIN_SHARPNESS = 60;

/** `rgba` is canvas pixel data (4 bytes a pixel) of a `width` x `height` frame. */
export function frameQuality(rgba: ArrayLike<number>, width: number, height: number): FrameQuality {
  if (width < 3 || height < 3 || rgba.length < width * height * 4) return { brightness: 0, sharpness: 0, isUsable: false };
  const grey = new Float32Array(width * height);
  let sum = 0;
  for (let index = 0; index < width * height; index += 1) {
    const value = 0.299 * rgba[index * 4]! + 0.587 * rgba[index * 4 + 1]! + 0.114 * rgba[index * 4 + 2]!;
    grey[index] = value;
    sum += value;
  }
  const brightness = sum / (width * height);
  let count = 0;
  let mean = 0;
  let squares = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const at = y * width + x;
      const laplacian = grey[at - width]! + grey[at + width]! + grey[at - 1]! + grey[at + 1]! - 4 * grey[at]!;
      count += 1;
      const delta = laplacian - mean;
      mean += delta / count;
      squares += delta * (laplacian - mean);
    }
  }
  const sharpness = count > 1 ? squares / (count - 1) : 0;
  return { brightness, sharpness, isUsable: brightness >= MIN_BRIGHTNESS && brightness <= MAX_BRIGHTNESS && sharpness >= MIN_SHARPNESS };
}
