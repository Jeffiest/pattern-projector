/**
 * Raster images (PNG, JPEG, WebP, ...) store their size in pixels. How many
 * pixels make an inch (DPI) is optional metadata, read here from PNG (pHYs),
 * JPEG (JFIF or EXIF), WebP (EXIF), TIFF and BMP headers.
 */

/** DPI choices offered for images (scans are usually 300 or 600). */
export const IMAGE_DPI_OPTIONS = [72, 96, 150, 200, 300, 400, 600];

/** Choices for a DPI picker: the standard ones plus the current value. */
export function dpiChoices(
  options: number[],
  current: number | null,
): number[] {
  if (current === null || options.includes(current)) return options;
  return [...options, current].sort((a, b) => a - b);
}

const METERS_PER_INCH = 0.0254;
const CM_PER_INCH = 2.54;

/** The image's DPI from its metadata, or null when it doesn't say. */
export function readImageDpi(bytes: Uint8Array): number | null {
  const dpi =
    pngDpi(bytes) ??
    jpegDpi(bytes) ??
    webpDpi(bytes) ??
    tiffDpi(bytes, 0) ??
    bmpDpi(bytes);
  if (dpi === null || !(dpi >= 10 && dpi <= 10000)) return null;
  return Math.round(dpi * 100) / 100;
}

/** Reads the start of the file, where the metadata lives. */
export async function readImageFileDpi(file: Blob): Promise<number | null> {
  try {
    const head = await file.slice(0, 512 * 1024).arrayBuffer();
    return readImageDpi(new Uint8Array(head));
  } catch {
    return null;
  }
}

function view(b: Uint8Array): DataView {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

function ascii(b: Uint8Array, start: number, length: number): string {
  if (start < 0 || start + length > b.length) return "";
  return String.fromCharCode(...b.subarray(start, start + length));
}

function pngDpi(b: Uint8Array): number | null {
  if (ascii(b, 1, 3) !== "PNG" || b[0] !== 0x89) return null;
  const v = view(b);
  let pos = 8;
  while (pos + 8 <= b.length) {
    const length = v.getUint32(pos);
    const type = ascii(b, pos + 4, 4);
    if (type === "pHYs") {
      if (pos + 17 > b.length) return null;
      const pixelsPerUnitX = v.getUint32(pos + 8);
      const unit = b[pos + 16]; // 1 = metre, 0 = aspect ratio only
      return unit === 1 ? pixelsPerUnitX * METERS_PER_INCH : null;
    }
    if (type === "IDAT" || type === "IEND") return null; // pHYs comes before
    pos += 12 + length;
  }
  return null;
}

function jpegDpi(b: Uint8Array): number | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const v = view(b);
  let exifDpi: number | null = null;
  let pos = 2;
  while (pos + 4 <= b.length) {
    if (b[pos] !== 0xff) break;
    const marker = b[pos + 1];
    if (marker === 0xff) {
      pos += 1; // fill byte
      continue;
    }
    if (marker === 0xda || marker === 0xd9) break; // image data starts
    const length = v.getUint16(pos + 2);
    const start = pos + 4;
    if (marker === 0xe0 && ascii(b, start, 5) === "JFIF\0") {
      const units = b[start + 7]; // 1 = per inch, 2 = per cm, 0 = aspect only
      const density = start + 10 <= b.length ? v.getUint16(start + 8) : 0;
      if (density && units === 1) return density;
      if (density && units === 2) return density * CM_PER_INCH;
    }
    if (marker === 0xe1 && ascii(b, start, 6) === "Exif\0\0") {
      exifDpi ??= tiffDpi(b, start + 6);
    }
    pos += 2 + length;
  }
  return exifDpi;
}

/** EXIF and TIFF files share this layout; offsets are from `base`. */
function tiffDpi(b: Uint8Array, base: number): number | null {
  const order = ascii(b, base, 2);
  if ((order !== "II" && order !== "MM") || base + 8 > b.length) return null;
  const le = order === "II";
  const v = view(b);
  if (v.getUint16(base + 2, le) !== 42) return null;
  const ifd = base + v.getUint32(base + 4, le);
  if (ifd + 2 > b.length) return null;

  let resolution: number | null = null;
  let unit = 2; // default: inches
  const count = v.getUint16(ifd, le);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > b.length) break;
    const tag = v.getUint16(entry, le);
    if (tag === 0x011a) {
      // XResolution: a fraction stored elsewhere
      const at = base + v.getUint32(entry + 8, le);
      if (at + 8 <= b.length) {
        const denominator = v.getUint32(at + 4, le);
        if (denominator) resolution = v.getUint32(at, le) / denominator;
      }
    } else if (tag === 0x0128) {
      unit = v.getUint16(entry + 8, le); // ResolutionUnit
    }
  }
  if (!resolution) return null;
  if (unit === 2) return resolution;
  if (unit === 3) return resolution * CM_PER_INCH;
  return null; // 1 = no unit
}

function webpDpi(b: Uint8Array): number | null {
  if (ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 4) !== "WEBP") return null;
  const v = view(b);
  let pos = 12;
  while (pos + 8 <= b.length) {
    const size = v.getUint32(pos + 4, true);
    if (ascii(b, pos, 4) === "EXIF") {
      const start = pos + 8;
      // Some writers keep the JPEG-style "Exif\0\0" prefix
      return tiffDpi(b, ascii(b, start, 6) === "Exif\0\0" ? start + 6 : start);
    }
    pos += 8 + size + (size % 2);
  }
  return null;
}

function bmpDpi(b: Uint8Array): number | null {
  if (ascii(b, 0, 2) !== "BM" || b.length < 46) return null;
  const v = view(b);
  if (v.getUint32(14, true) < 40) return null; // old headers have no resolution
  const pixelsPerMeter = v.getInt32(38, true);
  return pixelsPerMeter > 0 ? pixelsPerMeter * METERS_PER_INCH : null;
}
