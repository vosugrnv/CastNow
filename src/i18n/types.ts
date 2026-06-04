export type AppLocale = "vi" | "en";

export const DEFAULT_LOCALE: AppLocale = "vi";
export const LOCALE_STORAGE_KEY = "castnow_locale_v1";

export type TranslationValues = Record<string, string | number>;
