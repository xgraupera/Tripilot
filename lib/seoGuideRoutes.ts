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
  "cost-of-living-lisbon": {
    en: "cost-of-living-lisbon",
    es: "coste-de-vida-lisboa",
  },
  "cost-of-living-vietnam": {
    en: "cost-of-living-vietnam",
    es: "coste-de-vida-vietnam",
  },
  "cost-of-living-mexico-city": {
    en: "cost-of-living-mexico-city",
    es: "coste-de-vida-ciudad-de-mexico",
  },
  "budget-thailand-1-month": {
    en: "budget-thailand-1-month",
    es: "presupuesto-tailandia-1-mes",
  },
  "is-japan-expensive": {
    en: "is-japan-expensive",
    es: "japon-es-caro",
  },
  "cost-of-living-seoul": {
    en: "cost-of-living-seoul",
    es: "coste-de-vida-seul",
  },
  "is-seoul-expensive": {
    en: "is-seoul-expensive",
    es: "seul-es-caro",
  },
  "cost-of-living-taiwan": {
    en: "cost-of-living-taiwan",
    es: "coste-de-vida-taiwan",
  },
  "is-taiwan-expensive": {
    en: "is-taiwan-expensive",
    es: "taiwan-es-caro",
  },
  "budget-colombia-1-month": {
    en: "budget-colombia-1-month",
    es: "presupuesto-colombia-1-mes",
  },
  "is-bali-expensive": {
    en: "is-bali-expensive",
    es: "bali-es-caro",
  },
};

export function getSeoGuideSlug(locale: SeoLocale, canonicalSlug: string) {
  return seoGuideLocalizedSlugs[canonicalSlug]?.[locale] ?? canonicalSlug;
}

export function getSeoGuidePath(locale: SeoLocale, canonicalSlug: string) {
  return `/${locale}/${getSeoGuideSlug(locale, canonicalSlug)}`;
}

export function getGuidesIndexPath(locale: SeoLocale) {
  return locale === "es" ? "/es/guias" : "/en/guides";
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
  const normalizedPath = pathname.split("?")[0].replace(/\/$/, "");

  if (normalizedPath === "/en/guides" || normalizedPath === "/es/guias") {
    return getGuidesIndexPath(locale);
  }

  const canonicalSlug = getSeoGuideCanonicalSlugFromPath(pathname);
  if (!canonicalSlug) return null;

  return getSeoGuidePath(locale, canonicalSlug);
}
