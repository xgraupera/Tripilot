const SUPPORTED_LOCALES = new Set(["es", "en"]);

export function getBaseUrl(req?: Request) {
  const origin = req?.headers.get("origin");
  if (process.env.NODE_ENV !== "production" && origin) {
    return origin.replace(/\/+$/, "");
  }

  const fromEnv =
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_URL;

  if (fromEnv) return fromEnv.replace(/\/+$/, "");

  if (origin) return origin.replace(/\/+$/, "");

  return "http://localhost:3000";
}

export function getLocaleFromRequest(req: Request, fallback: "es" | "en" = "es") {
  const referer = req.headers.get("referer");

  if (referer) {
    try {
      const firstSegment = new URL(referer).pathname
        .split("/")
        .filter(Boolean)[0];

      if (SUPPORTED_LOCALES.has(firstSegment)) {
        return firstSegment as "es" | "en";
      }
    } catch {
      // Ignore malformed referers and fall back to Accept-Language.
    }
  }

  const acceptLanguage = req.headers.get("accept-language") || "";
  if (acceptLanguage.toLowerCase().startsWith("en")) return "en";

  return fallback;
}

export function localizedUrl(req: Request, locale: "es" | "en", path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getBaseUrl(req)}/${locale}${normalizedPath}`;
}
