"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "navigation";
import { DropdownIconButton } from "./buttons/dropdown-icon-button";
import LanguageIcon from "@/_icons/language-icon";
import { localeData } from "locales";

export default function LanguageSwitcher({ ariaLabel }: { ariaLabel: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();

  const handleLanguageChange = (value: string) => {
    // Same page, other language (keeps the base path, e.g. /pattern-projector/)
    router.push(pathname, { locale: value });
  };

  return (
    <DropdownIconButton
      dropdownClassName="right-0 w-fill z-50"
      description={ariaLabel}
      icon={<LanguageIcon ariaLabel={ariaLabel} />}
      options={Object.entries(localeData)
        .sort()
        .map(([locale, language]) => ({
          value: locale,
          text: language,
        }))}
      setSelection={handleLanguageChange}
      selection={locale}
    />
  );
}
