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

const COUNTRY_LOCALES: Record<string, Locale> = {
  AE: "ar",
  BH: "ar",
  DZ: "ar",
  DJ: "ar",
  EG: "ar",
  IQ: "ar",
  JO: "ar",
  KM: "ar",
  KW: "ar",
  LB: "ar",
  LY: "ar",
  MA: "ar",
  MR: "ar",
  OM: "ar",
  PS: "ar",
  QA: "ar",
  SA: "ar",
  SD: "ar",
  SO: "ar",
  SY: "ar",
  TN: "ar",
  YE: "ar",
  ID: "id",
  TR: "tr",
  PK: "ur",
  RU: "ru",
  BY: "ru",
  KZ: "ru",
  UZ: "uz",
  KG: "ky",
  MY: "ms",
  BN: "ms",
};

export function localeFromCountry(countryCode: string | null | undefined): Locale | undefined {
  const code = countryCode?.trim().toUpperCase();
  return code && Object.hasOwn(COUNTRY_LOCALES, code) ? COUNTRY_LOCALES[code] : undefined;
}

export function localeFromAcceptLanguage(header: string | null | undefined): Locale | undefined {
  if (!header) return undefined;

  const preferences = header
    .split(",")
    .map((preference, index) => {
      const [tag, ...parameters] = preference.trim().split(";");
      const qualityParameter = parameters.find((parameter) => parameter.trim().startsWith("q="));
      const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
      return { tag: tag.toLowerCase(), quality, index };
    })
    .filter(({ tag, quality }) => tag && tag !== "*" && Number.isFinite(quality) && quality > 0 && quality <= 1)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { tag } of preferences) {
    const language = tag.split("-")[0];
    if (isLocale(language)) return language;
  }

  return undefined;
}

export function isLocale(value: string | null | undefined): value is Locale {
  return LOCALES.some((locale) => locale.code === value);
}

export function localeDirection(locale: Locale) {
  return LOCALES.find((item) => item.code === locale)?.dir ?? "rtl";
}
