export type SeoLocale = "en" | "es";

const seoGuideLocalizedSlugs: Record<string, Record<SeoLocale, string>> = {
  "cost-of-living-bali": {
    en: "cost-of-living-bali",
    es: "coste-de-vida-bali",
  },
  "budget-japan-1-month": {
    en: "budget-japan-1-month",
    es: "presupuesto-japon-1-mes",
  },
  "is-1000-euro-enough-thailand": {
    en: "is-1000-euro-enough-thailand",
    es: "1000-euros-tailandia",
  },
};

export function getSeoGuideSlug(locale: SeoLocale, canonicalSlug: string) {
  return seoGuideLocalizedSlugs[canonicalSlug]?.[locale] ?? canonicalSlug;
}

export function getSeoGuidePath(locale: SeoLocale, canonicalSlug: string) {
  return `/${locale}/${getSeoGuideSlug(locale, canonicalSlug)}`;
}

export function getSeoGuideAlternates(canonicalSlug: string) {
  return {
    en: getSeoGuidePath("en", canonicalSlug),
    es: getSeoGuidePath("es", canonicalSlug),
    "x-default": getSeoGuidePath("en", canonicalSlug),
  };
}

export function getSeoGuideCanonicalSlugFromPath(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const locale = segments[0] === "es" ? "es" : segments[0] === "en" ? "en" : null;
  const localizedSlug = locale ? segments[1] : segments[0];

  if (!localizedSlug) return null;

  return (
    Object.entries(seoGuideLocalizedSlugs).find(
      ([canonicalSlug, localized]) =>
        canonicalSlug === localizedSlug ||
        localized.en === localizedSlug ||
        localized.es === localizedSlug
    )?.[0] ?? null
  );
}

export function getSeoGuideAlternatePathForPath(
  pathname: string,
  locale: SeoLocale
) {
  const canonicalSlug = getSeoGuideCanonicalSlugFromPath(pathname);
  if (!canonicalSlug) return null;

  return getSeoGuidePath(locale, canonicalSlug);
}
