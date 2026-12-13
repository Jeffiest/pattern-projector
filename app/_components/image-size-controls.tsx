import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/_components/buttons/button";
import { ButtonStyle } from "@/_components/theme/styles";
import {
  useTransformContext,
  useTransformerContext,
} from "@/_hooks/use-transform-context";
import { FitMode, ImageSizing, fitToCanvas } from "@/_lib/image-fit";
import { CM, getPtDensity } from "@/_lib/unit";

/** Fit, fill or stretch the picture to the calibrated canvas. */
export function useImageFit(sizing: ImageSizing) {
  const transform = useTransformContext();
  const transformer = useTransformerContext();
  return (mode: FitMode) => {
    if (!sizing.size) return;
    const fitted = fitToCanvas(
      mode,
      sizing.size,
      sizing.canvas,
      sizing.patternScale,
      transform,
    );
    sizing.setSize(fitted.size);
    transformer.setLocalTransform(fitted.localTransform);
  };
}

/** Shortcut in the DPI question: skip the DPI and fit to the canvas. */
export function FitToCanvasButton({
  sizing,
  onDone,
}: {
  sizing: ImageSizing;
  onDone: () => void;
}) {
  const t = useTranslations("ImageSize");
  const fit = useImageFit(sizing);
  return (
    <Button
      onClick={() => {
        fit("fit");
        onDone();
      }}
    >
      {t("fitToCanvas")}
    </Button>
  );
}

/** Size controls for pictures, shown in the scale menu. */
export default function ImageSizeControls({ sizing }: { sizing: ImageSizing }) {
  const t = useTranslations("ImageSize");
  const fit = useImageFit(sizing);
  const ptDensity = getPtDensity(sizing.unitOfMeasure);
  const unit = sizing.unitOfMeasure === CM ? "cm" : "in";

  // Shown in inches/cm on the canvas (after pattern scale)
  const toUnits = (px: number) => (px * sizing.patternScale) / ptDensity;

  function setDimension(dimension: "width" | "height", value: number) {
    const size = sizing.size;
    if (!size || !(value > 0)) return;
    const px = (value * ptDensity) / sizing.patternScale;
    if (sizing.keepAspect) {
      const k = px / size[dimension];
      sizing.setSize({ width: size.width * k, height: size.height * k });
    } else {
      sizing.setSize({ ...size, [dimension]: px });
    }
  }

  const smallButton = "!px-2 !py-1 text-sm";

  return (
    <div className="flex flex-col gap-2 w-full">
      <span className="text-sm font-medium text-gray-900 dark:text-white ml-1">
        {t("title")}
      </span>
      <div className="flex items-center gap-1 text-sm">
        <DimensionInput
          label={t("width")}
          value={sizing.size ? toUnits(sizing.size.width) : undefined}
          onCommit={(v) => setDimension("width", v)}
        />
        <span aria-hidden>×</span>
        <DimensionInput
          label={t("height")}
          value={sizing.size ? toUnits(sizing.size.height) : undefined}
          onCommit={(v) => setDimension("height", v)}
        />
        <span>{unit}</span>
      </div>
      <label className="flex items-center gap-2 text-sm ml-1">
        <input
          type="checkbox"
          checked={sizing.keepAspect}
          onChange={(e) => sizing.setKeepAspect(e.target.checked)}
        />
        {t("keepProportions")}
      </label>
      <div className="flex flex-wrap gap-1">
        <Button className={smallButton} onClick={() => fit("fit")}>
          {t("fit")}
        </Button>
        <Button className={smallButton} onClick={() => fit("fill")}>
          {t("fill")}
        </Button>
        <Button className={smallButton} onClick={() => fit("stretch")}>
          {t("stretch")}
        </Button>
        {sizing.isCustom && sizing.realSize && (
          <Button
            className={smallButton}
            style={ButtonStyle.OUTLINE}
            onClick={() => sizing.setSize(null)}
          >
            {t("realSize")}
          </Button>
        )}
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-400 ml-1">
        {t("hint")}
      </p>
    </div>
  );
}

/** Number box that only applies its value on Enter or when it loses focus. */
function DimensionInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number | undefined;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const formatted =
    value === undefined ? "" : String(Math.round(value * 100) / 100);
  const shown = text ?? formatted;
  return (
    <input
      aria-label={label}
      title={label}
      inputMode="decimal"
      className="w-20 h-9 px-2 bg-gray-50 border border-gray-300 text-gray-900 rounded-lg dark:bg-black dark:border-gray-600 dark:text-white"
      value={shown}
      onFocus={() => setText(formatted)}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (text !== null && text !== formatted) onCommit(Number(text));
        setText(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
