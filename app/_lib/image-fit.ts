import Matrix from "ml-matrix";
import { translate } from "@/_lib/geometry";
import { Point } from "@/_lib/point";

/**
 * Sizing pictures freely on the calibrated canvas.
 *
 * Units: a picture's size is in its own CSS pixels before the pattern scale
 * ("picture units"). On the canvas, 96 CSS px are one inch.
 */

export interface Size {
  width: number;
  height: number;
}

/** Everything the size controls need, passed down from the calibrate page. */
export interface ImageSizing {
  /** Current size in picture units; null until the picture has loaded. */
  size: Size | null;
  /** Size from the picture's DPI, used by "Real size". */
  realSize: Size | null;
  /** True when the user chose a size instead of the DPI size. */
  isCustom: boolean;
  /** The calibrated canvas (grid) in CSS px. */
  canvas: Size;
  patternScale: number;
  unitOfMeasure: string;
  keepAspect: boolean;
  setKeepAspect: (keepAspect: boolean) => void;
  /** null goes back to the DPI size. */
  setSize: (size: Size | null) => void;
}

export type FitMode = "fit" | "fill" | "stretch";

/**
 * Size and placement that make the picture fit, fill, or exactly match the
 * canvas, centred on it. Keeps the current rotation/flip; a quarter turn
 * swaps which side matches the canvas width.
 */
export function fitToCanvas(
  mode: FitMode,
  picture: Size,
  canvas: Size,
  patternScale: number,
  localTransform: Matrix,
): { size: Size; localTransform: Matrix } {
  const a = localTransform.get(0, 0);
  const b = localTransform.get(0, 1);
  const c = localTransform.get(1, 0);
  const d = localTransform.get(1, 1);
  const zoom = Math.sqrt(Math.abs(a * d - b * c)) || 1;
  const quarterTurned = Math.abs(b) > Math.abs(a);
  const target = quarterTurned
    ? { width: canvas.height, height: canvas.width }
    : canvas;

  const canvasPxPerUnit = patternScale * zoom;
  let size: Size;
  if (mode === "stretch") {
    size = {
      width: target.width / canvasPxPerUnit,
      height: target.height / canvasPxPerUnit,
    };
  } else {
    const pick = mode === "fit" ? Math.min : Math.max;
    const k = pick(
      target.width / (picture.width * canvasPxPerUnit),
      target.height / (picture.height * canvasPxPerUnit),
    );
    size = { width: picture.width * k, height: picture.height * k };
  }

  // Keep rotation/flip (no translation), then put the centre on the canvas centre
  const linear = new Matrix([
    [a, b, 0],
    [c, d, 0],
    [0, 0, 1],
  ]);
  const placed = translate({ x: canvas.width / 2, y: canvas.height / 2 })
    .mmul(linear)
    .mmul(
      translate({
        x: (-size.width * patternScale) / 2,
        y: (-size.height * patternScale) / 2,
      }),
    );
  return { size, localTransform: placed };
}

/** Resize handles: corners and edge midpoints, named by compass direction. */
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/**
 * New size when a handle is dragged by `delta` (picture units, measured in
 * the picture's own frame), and how far the top-left corner must move so the
 * opposite side stays put. Corners keep proportions when `keepAspect`;
 * edges always stretch one direction.
 */
export function resizeFromHandle(
  handle: Handle,
  start: Size,
  delta: Point,
  keepAspect: boolean,
  minSize: number,
): { size: Size; shift: Point } {
  const east = handle.includes("e");
  const west = handle.includes("w");
  const south = handle.includes("s");
  const north = handle.includes("n");

  let width = start.width + (east ? delta.x : west ? -delta.x : 0);
  let height = start.height + (south ? delta.y : north ? -delta.y : 0);

  const isCorner = (east || west) && (north || south);
  if (isCorner && keepAspect) {
    // Project the pointer onto the corner's diagonal
    const k =
      (width * start.width + height * start.height) /
      (start.width ** 2 + start.height ** 2);
    const minK = Math.max(minSize / start.width, minSize / start.height);
    const kk = Math.max(k, minK);
    width = start.width * kk;
    height = start.height * kk;
  } else {
    width = Math.max(width, minSize);
    height = Math.max(height, minSize);
  }

  return {
    size: { width, height },
    shift: {
      x: west ? start.width - width : 0,
      y: north ? start.height - height : 0,
    },
  };
}
