import { ReactNode } from "react";
import { useTranslations } from "next-intl";
import Modal from "@/_components/modal/modal";
import ModalContent from "@/_components/modal/modal-content";
import { ModalTitle } from "@/_components/modal/modal-title";
import { ModalText } from "@/_components/modal/modal-text";
import { ModalActions } from "@/_components/modal/modal-actions";
import { Button } from "@/_components/buttons/button";
import { ButtonStyle } from "@/_components/theme/styles";
import { SVG_DPI_OPTIONS } from "@/_lib/svg-size";
import { IMAGE_DPI_OPTIONS, dpiChoices } from "@/_lib/image-dpi";

/**
 * Asks which DPI an SVG was exported at, for SVGs whose size has no units,
 * or how many pixels make an inch in a picture (PNG, JPEG, ...).
 * The suggested DPI is highlighted.
 */
export default function SvgDpiModal({
  open,
  suggestedDpi,
  onChoose,
  isImage = false,
  extraAction,
}: {
  open: boolean;
  suggestedDpi: number;
  onChoose: (dpi: number) => void;
  isImage?: boolean;
  /** Another way out, e.g. "Fit to canvas" for pictures */
  extraAction?: ReactNode;
}) {
  const t = useTranslations("SvgDpiModal");
  const options = isImage
    ? dpiChoices(IMAGE_DPI_OPTIONS, suggestedDpi)
    : SVG_DPI_OPTIONS;

  return (
    <Modal open={open}>
      <ModalContent>
        <ModalTitle>{t(isImage ? "imageTitle" : "title")}</ModalTitle>
        <ModalText>{t(isImage ? "imageDescription" : "description")}</ModalText>
        <ModalText>{t("changeLater")}</ModalText>
      </ModalContent>
      <ModalActions>
        {/* Own row so the options read low to high (ModalActions reverses its children) */}
        <div className="flex flex-wrap justify-end gap-2">
          {extraAction && (
            <div className="w-full flex justify-end">{extraAction}</div>
          )}
          {options.map((dpi) => (
            <Button
              key={dpi}
              style={
                dpi === suggestedDpi ? ButtonStyle.FILLED : ButtonStyle.OUTLINE
              }
              onClick={() => onChoose(dpi)}
            >
              {t("option", { dpi })}
            </Button>
          ))}
        </div>
      </ModalActions>
    </Modal>
  );
}
