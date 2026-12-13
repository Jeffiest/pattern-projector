import { Layers } from "@/_lib/layers";
import { LoadStatusEnum } from "@/_lib/load-status-enum";
import { MenuStates, getDefaultMenuStates } from "@/_lib/menu-states";
import { CSS_PIXELS_PER_INCH } from "@/_lib/pixels-per-inch";
import { readImageFileDpi } from "@/_lib/image-dpi";
import {
  CSSProperties,
  Dispatch,
  SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/**
 * Shows a raster image (PNG, JPEG, WebP, GIF, ...) at its physical size.
 * Images only know their size in pixels, so `dpi` says how many make an inch.
 */
export default function ImageViewer({
  file,
  dataUrl,
  imageStyle,
  dpi,
  patternScale,
  setFileLoadStatus,
  setLayoutWidth,
  setLayoutHeight,
  setPageCount,
  setLayers,
  setMenuStates,
  onDpiDetected,
  onError,
}: {
  file: File;
  dataUrl: string;
  imageStyle: CSSProperties;
  /** Pixels per inch; null until known. */
  dpi: number | null;
  patternScale: number;
  setFileLoadStatus: Dispatch<SetStateAction<LoadStatusEnum>>;
  setLayoutWidth: Dispatch<SetStateAction<number>>;
  setLayoutHeight: Dispatch<SetStateAction<number>>;
  setPageCount: Dispatch<SetStateAction<number>>;
  setLayers: (layers: Layers) => void;
  setMenuStates: Dispatch<SetStateAction<MenuStates>>;
  /** Called once the picture loads, with the DPI from its metadata or null. */
  onDpiDetected: (dpi: number | null) => void;
  /** Called when the browser can't decode the image (e.g. HEIC in Chrome). */
  onError: () => void;
}) {
  const [pixels, setPixels] = useState<{ width: number; height: number }>();

  // Read the DPI while the browser decodes the picture, but only report it
  // once the picture has loaded, so a broken file doesn't ask for a DPI.
  const dpiPromise = useMemo(() => readImageFileDpi(file), [file]);
  const fileRef = useRef(file);
  fileRef.current = file;

  useEffect(() => setPixels(undefined), [file]);

  // CSS pixels are 96 per inch
  const cssPerImagePixel = CSS_PIXELS_PER_INCH / (dpi ?? CSS_PIXELS_PER_INCH);
  const width = pixels ? pixels.width * cssPerImagePixel : 0;
  const height = pixels ? pixels.height * cssPerImagePixel : 0;

  useEffect(() => {
    if (!width || !height) return;
    setLayoutWidth(width * patternScale);
    setLayoutHeight(height * patternScale);
  }, [width, height, patternScale, setLayoutWidth, setLayoutHeight]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt=""
      draggable={false}
      className="pointer-events-none max-w-none"
      style={{
        ...imageStyle,
        width: pixels ? width : undefined,
        height: pixels ? height : undefined,
        transform: patternScale === 1 ? undefined : `scale(${patternScale})`,
        transformOrigin: "top left",
        backgroundColor: "white",
      }}
      onLoad={(e) => {
        const img = e.currentTarget;
        setPixels({ width: img.naturalWidth, height: img.naturalHeight });
        setFileLoadStatus(LoadStatusEnum.SUCCESS);
        setPageCount(1);
        setLayers({});
        setMenuStates(getDefaultMenuStates());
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
  );
}
