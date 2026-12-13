/** @type {import('next-sitemap').IConfig} */
const siteUrl = "https://tripilot.app";

const localizedSeoGuideSlugs = {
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

const publicStaticPaths = [
  "/en",
  "/es",
  "/en/about",
  "/es/about",
  "/en/contact",
  "/es/contact",
  "/en/guides",
  "/es/guias",
  "/en/privacy",
  "/es/privacy",
  "/en/terms",
  "/es/terms",
];

const seoGuidePaths = Object.values(localizedSeoGuideSlugs).flatMap((slugs) => [
  `/en/${slugs.en}`,
  `/es/${slugs.es}`,
]);

const publicPaths = [...new Set([...publicStaticPaths, ...seoGuidePaths])];

const privatePaths = [
  "/en/finanzas*",
  "/es/finanzas*",
  "/api/*",
  "/en/dashboard*",
  "/es/dashboard*",
  "/en/login",
  "/es/login",
  "/en/profile*",
  "/es/profile*",
  "/en/reset-password*",
  "/es/reset-password*",
];

const legacyDuplicatePaths = [
  "/cost-of-living-bali",
  "/budget-japan-1-month",
  "/is-1000-euro-enough-thailand",
  "/es/cost-of-living-bali",
  "/es/budget-japan-1-month",
  "/es/is-1000-euro-enough-thailand",
  "/en/coste-de-vida-bali",
  "/en/presupuesto-japon-1-mes",
  "/en/1000-euros-tailandia",
];

module.exports = {
  siteUrl,
  generateRobotsTxt: true,
  sitemapSize: 7000,
  exclude: [...privatePaths, ...legacyDuplicatePaths],
  robotsTxtOptions: {
    policies: [
      {
        userAgent: "*",
        allow: "/",
        disallow: privatePaths.map((path) => path.replace(/\*$/, "")),
      },
    ],
  },
  additionalPaths: async (config) =>
    Promise.all(publicPaths.map((path) => config.transform(config, path))),
};
