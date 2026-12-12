/**
 * Photos are re-encoded in the browser before upload. Drawing the image onto a canvas and saving it again keeps only the pixels,
 * so location, camera and time data (EXIF) never leave the phone, and a 12 MP photo shrinks to a few hundred KB.
 */

export const MAX_EDGE = 2000;
export const JPEG_QUALITY = 0.85;

/** The size an image is drawn at: the longer edge at most `max`, the proportions kept, never enlarged. */
export function fitWithin(width: number, height: number, max: number = MAX_EDGE): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Turns a picked image into a metadata-free JPEG. Throws a message the technician can read when the browser cannot decode it. */
export async function reencodeToJpeg(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This photo format can't be read here. Take the photo again or choose a JPEG.");
  }
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare photos.");
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob) throw new Error("The photo could not be prepared. Try again.");
  return blob;
}
