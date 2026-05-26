export const GA_MEASUREMENT_ID = "G-FXHHGMCYL6";
const POSTHOG_KEY =
  process.env.NEXT_PUBLIC_POSTHOG_KEY ||
  "phc_B9g2ckSfWUdaBWYv3Ct2Ree5Mmmdrdsnk7tPxqSguBww";
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
const DISTINCT_ID_KEY = "tripilot.analytics.distinctId";
export const ANALYTICS_CONSENT_KEY = "tripilot.analytics.consent";
export const ANALYTICS_CONSENT_EVENT = "tripilot:analytics-consent";
const FIRST_SEEN_KEY = "tripilot.analytics.firstSeen";

type AnalyticsValue = string | number | boolean | null | undefined;
export type AnalyticsParams = Record<string, AnalyticsValue>;
export type AnalyticsConsent = "accepted" | "rejected" | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
    __tripilotGaInitialized?: boolean;
    gtag?: (
      command: "config" | "event" | "js",
      target: string | Date,
      params?: AnalyticsParams
    ) => void;
  }
}

export function trackPageView(path: string) {
  if (!hasAnalyticsConsent()) return false;

  ensureGoogleAnalytics();
  window.gtag?.("config", GA_MEASUREMENT_ID, {
    page_path: path,
  });
  capturePostHog("page_view", { path });
  capturePostHog("$pageview", {
    path,
    current_url: window.location.href,
  });
  return true;
}

export function trackEvent(name: string, params: AnalyticsParams = {}) {
  if (!hasAnalyticsConsent()) return false;

  ensureGoogleAnalytics();
  const cleanParams = cleanAnalyticsParams(params);
  window.gtag?.("event", name, cleanParams);
  capturePostHog(name, cleanParams);
  return true;
}

export function identifyUser(email: string, params: AnalyticsParams = {}) {
  if (!hasAnalyticsConsent()) return;

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return;

  ensureGoogleAnalytics();
  const anonymousId = getDistinctId();
  capturePostHog(
    "$identify",
    {
      ...params,
      email: normalizedEmail,
      $anon_distinct_id: anonymousId,
    },
    normalizedEmail
  );

  try {
    window.localStorage.setItem(DISTINCT_ID_KEY, normalizedEmail);
  } catch {
    // Analytics must never block the app.
  }
}

export function getAnalyticsConsent(): AnalyticsConsent {
  if (typeof window === "undefined") return null;

  try {
    const value = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent() {
  return getAnalyticsConsent() === "accepted";
}

export function setAnalyticsConsent(value: Exclude<AnalyticsConsent, null>) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, value);
    if (value === "rejected") {
      setGoogleAnalyticsDisabled(true);
      deleteKnownAnalyticsCookies();
      window.localStorage.removeItem(DISTINCT_ID_KEY);
      window.localStorage.removeItem(FIRST_SEEN_KEY);
    } else {
      setGoogleAnalyticsDisabled(false);
    }
  } catch {
    // Consent UI should keep working even if storage is unavailable.
  }

  window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT));
}

export function ensureAnalyticsQueue() {
  if (typeof window === "undefined") return;

  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    ((...args) => {
      window.dataLayer?.push(args);
    });
}

function ensureGoogleAnalytics() {
  if (typeof window === "undefined") return;

  ensureAnalyticsQueue();
  setGoogleAnalyticsDisabled(false);

  if (!window.__tripilotGaInitialized) {
    window.__tripilotGaInitialized = true;
    window.gtag?.("js", new Date());
  }

  if (document.getElementById("google-analytics-loader")) return;

  const script = document.createElement("script");
  script.id = "google-analytics-loader";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
}

function setGoogleAnalyticsDisabled(disabled: boolean) {
  if (typeof window === "undefined") return;

  const googleDisableKey = `ga-disable-${GA_MEASUREMENT_ID}`;
  (window as unknown as Record<string, boolean>)[googleDisableKey] = disabled;
}

function deleteKnownAnalyticsCookies() {
  if (typeof document === "undefined") return;

  const names = document.cookie
    .split(";")
    .map((cookie) => cookie.split("=")[0]?.trim())
    .filter(
      (name): name is string =>
        Boolean(name) &&
        (name === "_ga" ||
          name.startsWith("_ga_") ||
          name === "_gid" ||
          name.startsWith("_gat"))
    );

  const hostname = window.location.hostname;
  const parts = hostname.split(".");
  const domains = new Set<string>(["", hostname, `.${hostname}`]);

  for (let index = 1; index < parts.length - 1; index += 1) {
    const domain = `.${parts.slice(index).join(".")}`;
    domains.add(domain);
  }

  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax${domain ? `; domain=${domain}` : ""}`;
    }
  }
}

function cleanAnalyticsParams(params: AnalyticsParams) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined)
  ) as AnalyticsParams;
}

function getDistinctId() {
  try {
    const existing = window.localStorage.getItem(DISTINCT_ID_KEY);
    if (existing) return existing;

    const next =
      typeof window.crypto?.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(DISTINCT_ID_KEY, next);
    return next;
  } catch {
    return "anonymous";
  }
}

function capturePostHog(
  name: string,
  params: AnalyticsParams = {},
  distinctId?: string
) {
  if (!POSTHOG_KEY || typeof window === "undefined") return;

  const payload = JSON.stringify({
    api_key: POSTHOG_KEY,
    event: name,
    distinct_id: distinctId || getDistinctId(),
    properties: {
      ...params,
      path: window.location.pathname,
      url: window.location.href,
      app: "tripilot",
    },
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      const sent = navigator.sendBeacon(`${POSTHOG_HOST}/capture/`, blob);
      if (sent) return;
    }

    void fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // Analytics must never block the app.
    });
  } catch {
    // Analytics must never block the app.
  }
}
