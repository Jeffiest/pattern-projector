import { dpiChoices, readImageDpi } from "@/_lib/image-dpi";

// Tiny hand-built file headers: just enough bytes for the DPI metadata.

function bytes(...parts: (number[] | string)[]): Uint8Array {
  const out: number[] = [];
  for (const part of parts) {
    if (typeof part === "string") {
      for (const c of part) out.push(c.charCodeAt(0));
    } else {
      out.push(...part);
    }
  }
  return new Uint8Array(out);
}
const u16be = (n: number) => [(n >> 8) & 255, n & 255];
const u32be = (n: number) => [
  (n >>> 24) & 255,
  (n >> 16) & 255,
  (n >> 8) & 255,
  n & 255,
];
const u16le = (n: number) => u16be(n).reverse();
const u32le = (n: number) => u32be(n).reverse();

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function png(pixelsPerMeter: number, unit: number) {
  return bytes(
    PNG_SIGNATURE,
    u32be(13),
    "IHDR",
    new Array(13).fill(0),
    [0, 0, 0, 0],
    u32be(9),
    "pHYs",
    u32be(pixelsPerMeter),
    u32be(pixelsPerMeter),
    [unit],
    [0, 0, 0, 0],
    u32be(0),
    "IDAT",
    [0, 0, 0, 0],
  );
}

function jfif(units: number, density: number) {
  return bytes(
    [0xff, 0xd8],
    [0xff, 0xe0],
    u16be(16),
    "JFIF\0",
    [1, 2],
    [units],
    u16be(density),
    u16be(density),
    [0, 0],
    [0xff, 0xda],
  );
}

/** Little-endian TIFF/EXIF block with XResolution and ResolutionUnit. */
function tiffBlock(resolution: number, unit: number) {
  // header (8) + IFD: count (2) + 2 entries (24) + next IFD (4) = 38; rational at 38
  return bytes(
    "II",
    u16le(42),
    u32le(8),
    u16le(2),
    u16le(0x011a),
    u16le(5),
    u32le(1),
    u32le(38),
    u16le(0x0128),
    u16le(3),
    u32le(1),
    u16le(unit),
    [0, 0],
    u32le(0),
    u32le(resolution),
    u32le(1),
  );
}

test("PNG pHYs in pixels per metre", () => {
  expect(readImageDpi(png(11811, 1))).toBe(300); // 11811 px/m = 300 DPI
  expect(readImageDpi(png(2835, 1))).toBe(72.01);
  expect(readImageDpi(png(1, 0))).toBeNull(); // aspect ratio only
});

test("PNG without pHYs has no DPI", () => {
  expect(
    readImageDpi(bytes(PNG_SIGNATURE, u32be(0), "IDAT", [0, 0, 0, 0])),
  ).toBeNull();
});

test("JPEG JFIF density", () => {
  expect(readImageDpi(jfif(1, 300))).toBe(300);
  expect(readImageDpi(jfif(2, 118))).toBe(299.72); // dots per cm
  expect(readImageDpi(jfif(0, 1))).toBeNull(); // aspect ratio only
});

test("JPEG falls back to EXIF when JFIF has no units", () => {
  const exif = tiffBlock(600, 2);
  const file = bytes(
    [0xff, 0xd8],
    [0xff, 0xe0],
    u16be(16),
    "JFIF\0",
    [1, 2],
    [0],
    u16be(1),
    u16be(1),
    [0, 0],
    [0xff, 0xe1],
    u16be(2 + 6 + exif.length),
    "Exif\0\0",
    Array.from(exif),
    [0xff, 0xda],
  );
  expect(readImageDpi(file)).toBe(600);
});

test("TIFF resolution in inches and centimetres", () => {
  expect(readImageDpi(tiffBlock(300, 2))).toBe(300);
  expect(readImageDpi(tiffBlock(100, 3))).toBe(254);
  expect(readImageDpi(tiffBlock(300, 1))).toBeNull(); // no unit
});

test("WebP EXIF chunk", () => {
  const exif = tiffBlock(200, 2);
  const chunk = bytes("EXIF", u32le(exif.length), Array.from(exif));
  const file = bytes(
    "RIFF",
    u32le(4 + chunk.length),
    "WEBP",
    Array.from(chunk),
  );
  expect(readImageDpi(file)).toBe(200);
});

test("BMP pixels per metre", () => {
  const header = new Array(54).fill(0);
  header.splice(0, 2, 0x42, 0x4d); // "BM"
  header.splice(14, 4, ...u32le(40)); // BITMAPINFOHEADER
  header.splice(38, 4, ...u32le(3780)); // 96 DPI
  expect(readImageDpi(new Uint8Array(header))).toBe(96.01);
});

test("formats without DPI, and junk", () => {
  expect(readImageDpi(bytes("GIF89a", [0, 0, 0, 0]))).toBeNull();
  expect(readImageDpi(new Uint8Array([1, 2, 3]))).toBeNull();
  expect(readImageDpi(new Uint8Array([]))).toBeNull();
});

test("dpiChoices adds an unusual current value in order", () => {
  expect(dpiChoices([72, 300], null)).toEqual([72, 300]);
  expect(dpiChoices([72, 300], 300)).toEqual([72, 300]);
  expect(dpiChoices([72, 300], 254)).toEqual([72, 254, 300]);
});
