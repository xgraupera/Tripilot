"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ANALYTICS_CONSENT_EVENT,
  trackEvent,
  type AnalyticsParams,
} from "@/lib/analytics";

const SCROLL_THRESHOLDS = [25, 50, 75, 90] as const;
const ENGAGEMENT_SECONDS = [10, 30, 60] as const;
const SECTION_VISIBILITY_RATIO = 0.45;

export default function AnalyticsEngagementTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) return;

    const trackedScrollDepths = new Set<number>();
    const trackedEngagementSeconds = new Set<number>();
    const seenSections = new Set<string>();
    const startedForms = new Set<string>();
    const startTime = Date.now();
    let maxScrollPercent = getScrollPercent();
    let exitTracked = false;
    let ticking = false;

    const path = () => {
      const query = searchParams.toString();
      return query ? `${pathname}?${query}` : pathname;
    };

    const send = (eventName: string, params: AnalyticsParams = {}) =>
      trackEvent(eventName, {
        path: path(),
        ...params,
      });

    const trackVisibleSections = () => {
      document
        .querySelectorAll<HTMLElement>("[data-analytics-section]")
        .forEach((section) => {
          const sectionName = section.dataset.analyticsSection;
          if (!sectionName || seenSections.has(sectionName)) return;

          const rect = section.getBoundingClientRect();
          const visibleHeight =
            Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
          const ratio = Math.max(0, visibleHeight) / Math.max(rect.height, 1);

          if (ratio >= SECTION_VISIBILITY_RATIO) {
            const didTrack = send("section_seen", {
              section: sectionName,
              section_index: section.dataset.analyticsIndex
                ? Number(section.dataset.analyticsIndex)
                : null,
            });
            if (didTrack) seenSections.add(sectionName);
          }
        });
    };

    const handleScroll = () => {
      maxScrollPercent = Math.max(maxScrollPercent, getScrollPercent());

      for (const depth of SCROLL_THRESHOLDS) {
        if (
          maxScrollPercent >= depth &&
          !trackedScrollDepths.has(depth) &&
          send("scroll_depth_reached", {
            depth_percent: depth,
            max_scroll_percent: maxScrollPercent,
          })
        ) {
          trackedScrollDepths.add(depth);
        }
      }

      trackVisibleSections();
    };

    const scheduleScrollCheck = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        handleScroll();
      });
    };

    const handleClick = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-analytics-cta]")
          : null;

      if (!target) return;

      const link = target.closest<HTMLAnchorElement>("a[href]");
      const section = target.closest<HTMLElement>("[data-analytics-section]");
      send(target.dataset.analyticsEvent || "cta_clicked", {
        cta: target.dataset.analyticsCta || readableLabel(target),
        section: section?.dataset.analyticsSection ?? null,
        href: link?.getAttribute("href") ?? null,
      });
    };

    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const field = target?.closest<HTMLElement>("input, select, textarea");
      const form = field?.closest<HTMLElement>("[data-analytics-form]");
      const formName = form?.dataset.analyticsForm;

      if (!field || !formName || startedForms.has(formName)) return;

      const section = form.closest<HTMLElement>("[data-analytics-section]");
      if (
        send("form_started", {
          form: formName,
          field:
            field.dataset.analyticsField ||
            field.getAttribute("name") ||
            field.getAttribute("type") ||
            null,
          section: section?.dataset.analyticsSection ?? null,
        })
      ) {
        startedForms.add(formName);
      }
    };

    const trackExit = () => {
      if (exitTracked) return;
      exitTracked = true;
      maxScrollPercent = Math.max(maxScrollPercent, getScrollPercent());

      send("page_exit", {
        engaged_seconds: Math.max(0, Math.round((Date.now() - startTime) / 1000)),
        max_scroll_percent: maxScrollPercent,
        sections_seen: seenSections.size,
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") trackExit();
    };

    const timers = ENGAGEMENT_SECONDS.map((seconds) =>
      window.setTimeout(() => {
        if (trackedEngagementSeconds.has(seconds)) return;

        const didTrack = send("engagement_time_reached", {
          seconds,
          max_scroll_percent: maxScrollPercent,
          sections_seen: seenSections.size,
        });
        if (didTrack) trackedEngagementSeconds.add(seconds);
      }, seconds * 1000)
    );

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const section = entry.target as HTMLElement;
                const sectionName = section.dataset.analyticsSection;
                if (
                  !sectionName ||
                  seenSections.has(sectionName) ||
                  entry.intersectionRatio < SECTION_VISIBILITY_RATIO
                ) {
                  continue;
                }

                const didTrack = send("section_seen", {
                  section: sectionName,
                  section_index: section.dataset.analyticsIndex
                    ? Number(section.dataset.analyticsIndex)
                    : null,
                });
                if (didTrack) seenSections.add(sectionName);
              }
            },
            { threshold: SECTION_VISIBILITY_RATIO }
          );

    document
      .querySelectorAll<HTMLElement>("[data-analytics-section]")
      .forEach((section) => observer?.observe(section));

    window.addEventListener("scroll", scheduleScrollCheck, { passive: true });
    window.addEventListener("resize", scheduleScrollCheck);
    window.addEventListener("pagehide", trackExit);
    document.addEventListener("click", handleClick);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener(ANALYTICS_CONSENT_EVENT, handleScroll);

    handleScroll();

    return () => {
      observer?.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("scroll", scheduleScrollCheck);
      window.removeEventListener("resize", scheduleScrollCheck);
      window.removeEventListener("pagehide", trackExit);
      document.removeEventListener("click", handleClick);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, handleScroll);
    };
  }, [pathname, searchParams]);

  return null;
}

function getScrollPercent() {
  if (typeof window === "undefined") return 0;

  const documentHeight = Math.max(
    document.documentElement.scrollHeight,
    document.body.scrollHeight
  );
  const scrollableHeight = documentHeight - window.innerHeight;
  if (scrollableHeight <= 0) return 100;

  return Math.min(
    100,
    Math.max(0, Math.round((window.scrollY / scrollableHeight) * 100))
  );
}

function readableLabel(element: HTMLElement) {
  const label =
    element.getAttribute("aria-label") ||
    element.textContent?.trim().replace(/\s+/g, " ");

  return label ? label.slice(0, 80) : null;
}
