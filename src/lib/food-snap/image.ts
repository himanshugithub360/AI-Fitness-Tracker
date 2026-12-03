/** Rules for the photos we accept, shared by the browser and the server. */

export const SNAP_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type SnapImageType = (typeof SNAP_IMAGE_TYPES)[number];

/** The longest side after the browser shrinks a photo. Enough detail, small upload. */
export const SNAP_MAX_SIDE = 1024;
/** Server actions accept 1 MB by default; leave room for the rest of the form. */
export const SNAP_MAX_BYTES = 900 * 1024;

/** Width and height that fit inside a square of `max`, keeping the shape. Never enlarges. */
export function fitWithin(width: number, height: number, max = SNAP_MAX_SIDE) {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Checks the first bytes of a file, so a renamed text file cannot pass as a photo.
 * Returns the real image type, or null.
 */
export function sniffImageType(bytes: Uint8Array): SnapImageType | null {
  const starts = (...values: number[]) => values.every((value, i) => bytes[i] === value);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  // "RIFF" .... "WEBP"
  if (
    starts(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}
