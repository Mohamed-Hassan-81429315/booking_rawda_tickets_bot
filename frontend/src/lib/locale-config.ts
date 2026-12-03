export const LOCALES = [
  { code: "ar", name: "العربية", dir: "rtl" },
  { code: "en", name: "English", dir: "ltr" },
  { code: "id", name: "Bahasa Indonesia", dir: "ltr" },
  { code: "tr", name: "Türkçe", dir: "ltr" },
  { code: "ur", name: "اردو", dir: "rtl" },
  { code: "ru", name: "Русский", dir: "ltr" },
  { code: "uz", name: "O'zbek", dir: "ltr" },
  { code: "ky", name: "Кыргызча", dir: "ltr" },
  { code: "ms", name: "Bahasa Melayu", dir: "ltr" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];
export const LOCALE_CODES = LOCALES.map(({ code }) => code);

export function isLocale(value: string | null | undefined): value is Locale {
  return LOCALES.some((locale) => locale.code === value);
}

export function localeDirection(locale: Locale) {
  return LOCALES.find((item) => item.code === locale)?.dir ?? "rtl";
}
