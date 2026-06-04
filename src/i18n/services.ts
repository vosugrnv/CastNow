import type { AppLocale } from "./types";
import { getLocaleCatalog } from "./translate";

export function getServiceTitle(locale: AppLocale, serviceId: string, fallback: string): string {
  const services = getLocaleCatalog(locale).home.services as Record<string, string>;
  return services[serviceId] ?? fallback;
}

export function getExploreGroupTitle(locale: AppLocale, groupKey: string, fallback: string): string {
  const groups = getLocaleCatalog(locale).explore.groups as Record<string, string>;
  return groups[groupKey] ?? fallback;
}

/** Map CASTNOW_SERVICE_GROUPS index to stable keys */
export const EXPLORE_GROUP_KEYS = ["space", "look", "commercial", "concept"] as const;
