"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ANALYTICS_CONSENT_EVENT,
  hasAnalyticsConsent,
  trackEvent,
  trackPageView,
} from "@/lib/analytics";

const FIRST_SEEN_KEY = "tripilot.analytics.firstSeen";

export default function AnalyticsPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const returnUserTracked = useRef(false);

  useEffect(() => {
    if (!pathname) return;

    function trackCurrentPage() {
      if (!hasAnalyticsConsent()) return;

      const query = searchParams.toString();
      trackPageView(query ? `${pathname}?${query}` : pathname);
    }

    trackCurrentPage();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, trackCurrentPage);

    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, trackCurrentPage);
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    function trackReturnUser() {
      if (!hasAnalyticsConsent() || returnUserTracked.current) return;
      returnUserTracked.current = true;

      try {
        const firstSeen = window.localStorage.getItem(FIRST_SEEN_KEY);
        const now = Date.now();

        if (!firstSeen) {
          window.localStorage.setItem(FIRST_SEEN_KEY, String(now));
          return;
        }

        const firstSeenAt = Number(firstSeen);
        trackEvent("return_users", {
          days_since_first_seen: Number.isFinite(firstSeenAt)
            ? Math.max(0, Math.floor((now - firstSeenAt) / 86400000))
            : null,
        });
      } catch {
        // Analytics must never block the app.
      }
    }

    trackReturnUser();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, trackReturnUser);

    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, trackReturnUser);
    };
  }, []);

  return null;
}
