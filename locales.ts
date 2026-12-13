// Supported languages. Language names are not translated because we want them
// to be the same always, regardless of the current language.
// (Moved out of middleware.ts: GitHub Pages is static hosting and cannot run
// Next.js middleware, so every language is pre-rendered at build time instead.)
export const localeData = {
  cs: "Čeština",
  da: "Dansk",
  de: "Deutsch",
  en: "English",
  es: "Español",
  fr: "Français",
  hu: "Magyar",
  it: "Italiano",
  "nb-NO": "Norwegian Bokmål", // Needs to be in format nb-NO instead of nb_NO for next-intl to recognize it
  nl: "Nederlands",
  sl: "Slovenščina",
  sv: "Svenska",
  ta: "தமிழ்",
};

export const locales = Object.keys(localeData);
