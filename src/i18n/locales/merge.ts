/** Gộp các chunk locale (tránh một file vi/en quá dài). */
export function mergeLocales(...parts: Record<string, unknown>[]): Record<string, unknown> {
  return parts.reduce(
    (acc, part) => deepMerge(acc, part),
    {} as Record<string, unknown>,
  );
}

function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...target };
  for (const key of Object.keys(source)) {
    const sv = source[key];
    const tv = out[key];
    if (
      sv &&
      typeof sv === "object" &&
      !Array.isArray(sv) &&
      tv &&
      typeof tv === "object" &&
      !Array.isArray(tv)
    ) {
      out[key] = deepMerge(tv as Record<string, unknown>, sv as Record<string, unknown>);
    } else {
      out[key] = sv;
    }
  }
  return out;
}
