import Matrix from "ml-matrix";
import { fitToCanvas, resizeFromHandle } from "@/_lib/image-fit";
import { transformPoint } from "@/_lib/geometry";

const canvas = { width: 2400, height: 1600 }; // 25in x 16.67in
const picture = { width: 600, height: 600 };
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Where the picture's corners land on the canvas. */
function corners(size: { width: number; height: number }, m: Matrix, s = 1) {
  return [
    transformPoint({ x: 0, y: 0 }, m),
    transformPoint({ x: size.width * s, y: size.height * s }, m),
  ].map((p) => ({ x: round(p.x), y: round(p.y) }));
}

test("fit: whole picture inside the canvas, centred", () => {
  const r = fitToCanvas("fit", picture, canvas, 1, Matrix.eye(3));
  expect(r.size).toEqual({ width: 1600, height: 1600 });
  expect(corners(r.size, r.localTransform)).toEqual([
    { x: 400, y: 0 },
    { x: 2000, y: 1600 },
  ]);
});

test("fill: covers the canvas", () => {
  const r = fitToCanvas("fill", picture, canvas, 1, Matrix.eye(3));
  expect(r.size).toEqual({ width: 2400, height: 2400 });
  expect(corners(r.size, r.localTransform)).toEqual([
    { x: 0, y: -400 },
    { x: 2400, y: 2000 },
  ]);
});

test("stretch: exactly the canvas", () => {
  const r = fitToCanvas("stretch", picture, canvas, 1, Matrix.eye(3));
  expect(r.size).toEqual(canvas);
  expect(corners(r.size, r.localTransform)).toEqual([
    { x: 0, y: 0 },
    { x: 2400, y: 1600 },
  ]);
});

test("pattern scale is accounted for", () => {
  const r = fitToCanvas("stretch", picture, canvas, 2, Matrix.eye(3));
  expect(r.size).toEqual({ width: 1200, height: 800 });
  expect(corners(r.size, r.localTransform, 2)).toEqual([
    { x: 0, y: 0 },
    { x: 2400, y: 1600 },
  ]);
});

test("a quarter turn swaps the sides and stays on the canvas", () => {
  const quarterTurn = new Matrix([
    [0, -1, 500],
    [1, 0, 300],
    [0, 0, 1],
  ]);
  const r = fitToCanvas("stretch", picture, canvas, 1, quarterTurn);
  expect(r.size).toEqual({ width: 1600, height: 2400 });
  const pts = corners(r.size, r.localTransform);
  const xs = pts.map((p) => p.x).sort((a, b) => a - b);
  const ys = pts.map((p) => p.y).sort((a, b) => a - b);
  expect([xs, ys]).toEqual([
    [0, 2400],
    [0, 1600],
  ]);
});

test("corner drag keeps proportions along the diagonal", () => {
  const start = { width: 400, height: 200 };
  const r = resizeFromHandle("se", start, { x: 400, y: 200 }, true, 10);
  expect(r.size).toEqual({ width: 800, height: 400 });
  expect(r.shift).toEqual({ x: 0, y: 0 });
});

test("top-left corner drag moves the origin so bottom-right stays put", () => {
  const start = { width: 400, height: 200 };
  const r = resizeFromHandle("nw", start, { x: 200, y: 100 }, true, 10);
  expect(r.size).toEqual({ width: 200, height: 100 });
  expect(r.shift).toEqual({ x: 200, y: 100 });
});

test("free corner and edge drags stretch", () => {
  const start = { width: 400, height: 200 };
  expect(
    resizeFromHandle("se", start, { x: 100, y: -50 }, false, 10).size,
  ).toEqual({ width: 500, height: 150 });
  const west = resizeFromHandle("w", start, { x: -100, y: 999 }, true, 10);
  expect(west.size).toEqual({ width: 500, height: 200 });
  expect(west.shift).toEqual({ x: -100, y: 0 });
});

test("sizes never go below the minimum", () => {
  const start = { width: 400, height: 200 };
  expect(
    resizeFromHandle("e", start, { x: -1000, y: 0 }, true, 20).size.width,
  ).toBe(20);
  const corner = resizeFromHandle(
    "se",
    start,
    { x: -1000, y: -1000 },
    true,
    20,
  );
  expect(corner.size).toEqual({ width: 40, height: 20 });
});
