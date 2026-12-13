import { Layers } from "@/_lib/layers";
import { LoadStatusEnum } from "@/_lib/load-status-enum";
import { MenuStates, getDefaultMenuStates } from "@/_lib/menu-states";
import { readImageFileDpi } from "@/_lib/image-dpi";
import { Handle, Size, resizeFromHandle } from "@/_lib/image-fit";
import { transformPoint, translate } from "@/_lib/geometry";
import { Point } from "@/_lib/point";
import {
  useTransformContext,
  useTransformerContext,
} from "@/_hooks/use-transform-context";
import { Matrix, inverse } from "ml-matrix";
import {
  CSSProperties,
  Dispatch,
  PointerEvent,
  SetStateAction,
  useEffect,
  useMemo,
  useRef,
} from "react";

// Corners and edge midpoints: position as a fraction of the picture size
const HANDLES: { id: Handle; x: number; y: number; cursor: string }[] = [
  { id: "nw", x: 0, y: 0, cursor: "nwse-resize" },
  { id: "n", x: 0.5, y: 0, cursor: "ns-resize" },
  { id: "ne", x: 1, y: 0, cursor: "nesw-resize" },
  { id: "w", x: 0, y: 0.5, cursor: "ew-resize" },
  { id: "e", x: 1, y: 0.5, cursor: "ew-resize" },
  { id: "sw", x: 0, y: 1, cursor: "nesw-resize" },
  { id: "s", x: 0.5, y: 1, cursor: "ns-resize" },
  { id: "se", x: 1, y: 1, cursor: "nwse-resize" },
];

const HANDLE_COLOR = "#9333ea"; // the app's purple

/**
 * Shows a raster image (PNG, JPEG, WebP, GIF, ...). Its size comes from the
 * page: the DPI size, or one the user chose by dragging the resize handles
 * or the size menu.
 */
export default function ImageViewer({
  file,
  dataUrl,
  imageStyle,
  size,
  patternScale,
  perspective,
  showHandles,
  handleSize,
  keepAspect,
  setFileLoadStatus,
  setLayoutWidth,
  setLayoutHeight,
  setPageCount,
  setLayers,
  setMenuStates,
  onNaturalSize,
  onResize,
  onDpiDetected,
  onError,
}: {
  file: File;
  dataUrl: string;
  imageStyle: CSSProperties;
  /** Size in picture units (CSS px before pattern scale); null until known. */
  size: Size | null;
  patternScale: number;
  /** Screen -> canvas coordinates (inverse of the calibration). */
  perspective: Matrix;
  showHandles: boolean;
  /** Handle size in canvas px. */
  handleSize: number;
  keepAspect: boolean;
  setFileLoadStatus: Dispatch<SetStateAction<LoadStatusEnum>>;
  setLayoutWidth: Dispatch<SetStateAction<number>>;
  setLayoutHeight: Dispatch<SetStateAction<number>>;
  setPageCount: Dispatch<SetStateAction<number>>;
  setLayers: (layers: Layers) => void;
  setMenuStates: Dispatch<SetStateAction<MenuStates>>;
  /** The picture's size in image pixels, once decoded. */
  onNaturalSize: (size: Size) => void;
  /** A handle was dragged. */
  onResize: (size: Size) => void;
  /** Called once the picture loads, with the DPI from its metadata or null. */
  onDpiDetected: (dpi: number | null) => void;
  /** Called when the browser can't decode the image (e.g. HEIC in Chrome). */
  onError: () => void;
}) {
  const transform = useTransformContext();
  const transformer = useTransformerContext();

  // Read the DPI while the browser decodes the picture, but only report it
  // once the picture has loaded, so a broken file doesn't ask for a DPI.
  const dpiPromise = useMemo(() => readImageFileDpi(file), [file]);
  const fileRef = useRef(file);
  fileRef.current = file;

  useEffect(() => {
    if (!size) return;
    setLayoutWidth(size.width * patternScale);
    setLayoutHeight(size.height * patternScale);
  }, [size, patternScale, setLayoutWidth, setLayoutHeight]);

  // Handle dragging. Positions are measured in the picture's frame as it was
  // when the drag started, so rotation, flips and keystone don't matter.
  const drag = useRef<{
    handle: Handle;
    start: Point;
    size: Size;
    localTransform: Matrix;
  } | null>(null);

  function toPicture(e: PointerEvent, localTransform: Matrix): Point {
    const onCanvas = transformPoint(
      { x: e.clientX, y: e.clientY },
      perspective,
    );
    const content = transformPoint(onCanvas, inverse(localTransform));
    return { x: content.x / patternScale, y: content.y / patternScale };
  }

  function startDrag(e: PointerEvent<HTMLDivElement>, handle: Handle) {
    if (!size) return;
    // Don't start a text selection in the menus while dragging. That also
    // keeps focus where it is, so finish any typing in the size boxes first.
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      handle,
      start: toPicture(e, transform),
      size,
      localTransform: transform.clone(),
    };
  }

  function moveDrag(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const p = toPicture(e, d.localTransform);
    const minSize = (handleSize * 2) / patternScale;
    // Shift flips "keep proportions" for corner drags
    const result = resizeFromHandle(
      d.handle,
      d.size,
      { x: p.x - d.start.x, y: p.y - d.start.y },
      keepAspect !== e.shiftKey,
      minSize,
    );
    onResize(result.size);
    if (result.shift.x !== 0 || result.shift.y !== 0) {
      transformer.setLocalTransform(
        d.localTransform.mmul(
          translate({
            x: result.shift.x * patternScale,
            y: result.shift.y * patternScale,
          }),
        ),
      );
    }
  }

  function endDrag(e: PointerEvent<HTMLDivElement>) {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  // Handles are drawn inside the scaled picture, so undo the pattern scale
  const box = handleSize / patternScale;

  return (
    <div
      className="relative"
      style={{
        width: size ? size.width : undefined,
        height: size ? size.height : undefined,
        transform: patternScale === 1 ? undefined : `scale(${patternScale})`,
        transformOrigin: "top left",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt=""
        draggable={false}
        className="pointer-events-none max-w-none block"
        style={{
          ...imageStyle,
          width: size ? "100%" : undefined,
          height: size ? "100%" : undefined,
          backgroundColor: "white",
        }}
        onLoad={(e) => {
          const img = e.currentTarget;
          onNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
          setFileLoadStatus(LoadStatusEnum.SUCCESS);
          setPageCount(1);
          setLayers({});
          // Open the scale menu: it has the size controls and shows the handles
          setMenuStates({ ...getDefaultMenuStates(), scale: true });
          const loadedFile = file;
          dpiPromise.then((found) => {
            if (fileRef.current === loadedFile) onDpiDetected(found);
          });
        }}
        onError={() => {
          setFileLoadStatus(LoadStatusEnum.FAILED);
          onError();
        }}
      />
      {showHandles && size && (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ border: `${box / 8}px dashed ${HANDLE_COLOR}` }}
          />
          {HANDLES.map((h) => (
            <div
              key={h.id}
              data-resize-handle={h.id}
              className="absolute touch-none"
              style={{
                left: h.x * size.width - box / 2,
                top: h.y * size.height - box / 2,
                width: box,
                height: box,
                cursor: h.cursor,
                background: "white",
                border: `${box / 6}px solid ${HANDLE_COLOR}`,
                borderRadius: box / 5,
                boxSizing: "border-box",
              }}
              onPointerDown={(e) => startDrag(e, h.id)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
          ))}
        </>
      )}
    </div>
  );
}
