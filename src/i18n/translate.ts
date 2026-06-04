import type { AppLocale, TranslationValues } from "./types";
import { en, type EnCatalog } from "./locales/en";
import { vi, type ViCatalog } from "./locales/vi";

const catalogs: { vi: ViCatalog; en: EnCatalog } = { vi, en };

type Catalog = ViCatalog;

function getPath(obj: unknown, path: string): unknown {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

export function translate(locale: AppLocale, key: string, values?: TranslationValues): string {
  const raw = getPath(catalogs[locale], key);
  if (typeof raw !== "string") {
    const fallback = getPath(catalogs.vi, key);
    if (typeof fallback !== "string") return key;
    return interpolate(fallback, values);
  }
  return interpolate(raw, values);
}

function interpolate(template: string, values?: TranslationValues): string {
  if (!values) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const v = values[name];
    return v == null ? "" : String(v);
  });
}

export function localeDisplayName(locale: AppLocale, inLocale: AppLocale): string {
  return translate(inLocale, locale === "vi" ? "language.names.vi" : "language.names.en");
}

export function getLocaleCatalog(locale: AppLocale): ViCatalog | EnCatalog {
  return catalogs[locale];
}

export type { Catalog };
