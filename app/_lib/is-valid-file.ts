const pdfMimeTypes = ["application/pdf"];
const svgMimeTypes = [
  "image/svg+xml",
  "application/xml", // Drive classifies Inkscape SVGs as XML text on iPad
];

// Raster images. Every browser decodes PNG, JPEG, WebP, GIF, BMP, AVIF and
// ICO; HEIC and TIFF only open in Safari (others show an error).
const imageExtensions = [
  ".PNG",
  ".APNG",
  ".JPG",
  ".JPEG",
  ".JFIF",
  ".PJPEG",
  ".PJP",
  ".WEBP",
  ".GIF",
  ".BMP",
  ".DIB",
  ".AVIF",
  ".ICO",
  ".CUR",
  ".HEIC",
  ".HEIF",
  ".TIF",
  ".TIFF",
];

export const acceptedMimeTypes = [...pdfMimeTypes, ...svgMimeTypes, "image/*"];

export const acceptedExtensions = [".PDF", ".SVG", ...imageExtensions];

/** Value for the file picker's accept attribute. */
export const fileInputAccept = [
  ...acceptedMimeTypes,
  ...acceptedExtensions.map((e) => e.toLowerCase()),
].join(",");

export type FileKind = "pdf" | "svg" | "image";

function extensionOf(name: string): string {
  const lastDotIndex = name.lastIndexOf(".");
  return lastDotIndex === -1 ? "" : name.substring(lastDotIndex).toUpperCase();
}

/** Which viewer shows this file, or null when the app can't open it. */
export function getFileKind(file: File): FileKind | null {
  const type = file.type.toLowerCase();
  if (pdfMimeTypes.includes(type)) return "pdf";
  if (svgMimeTypes.includes(type)) return "svg";
  if (type.startsWith("image/")) return "image";

  // No (or a generic) type, e.g. from some cloud drives: go by extension
  const extension = extensionOf(file.name ?? "");
  if (extension === ".PDF") return "pdf";
  if (extension === ".SVG") return "svg";
  if (imageExtensions.includes(extension)) return "image";
  return null;
}

// Check if selected file is a PDF, SVG or image
export default function isValidFile(file: File): boolean {
  return getFileKind(file) !== null;
}
