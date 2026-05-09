/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: "https://tripilot.app",
  generateRobotsTxt: true,
  sitemapSize: 7000,
  exclude: [
    "/api/*",
    "/en/dashboard*",
    "/es/dashboard*",
    "/en/login",
    "/es/login",
    "/en/profile*",
    "/es/profile*",
    "/en/reset-password*",
    "/es/reset-password*",
    "/cost-of-living-bali",
    "/budget-japan-1-month",
    "/is-1000-euro-enough-thailand",
    "/es/cost-of-living-bali",
    "/es/budget-japan-1-month",
    "/es/is-1000-euro-enough-thailand",
  ],
  robotsTxtOptions: {
    policies: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/en/dashboard/",
          "/es/dashboard/",
          "/en/profile",
          "/es/profile",
          "/en/login",
          "/es/login",
          "/en/reset-password",
          "/es/reset-password",
        ],
      },
    ],
  },
  additionalPaths: async (config) => {
    const publicPaths = [
      "/en",
      "/es",
      "/en/about",
      "/es/about",
      "/en/contact",
      "/es/contact",
      "/en/privacy",
      "/es/privacy",
      "/en/terms",
      "/es/terms",
      "/en/cost-of-living-bali",
      "/es/coste-de-vida-bali",
      "/en/budget-japan-1-month",
      "/es/presupuesto-japon-1-mes",
      "/en/is-1000-euro-enough-thailand",
      "/es/1000-euros-tailandia",
    ];

    return Promise.all(
      publicPaths.map((path) => config.transform(config, path))
    );
  },
};
