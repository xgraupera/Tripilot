"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import {
  ANALYTICS_CONSENT_EVENT,
  getAnalyticsConsent,
  setAnalyticsConsent,
  type AnalyticsConsent,
} from "@/lib/analytics";

function subscribeAnalyticsConsent(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(ANALYTICS_CONSENT_EVENT, callback);
  return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, callback);
}

export default function AnalyticsConsentBanner() {
  const pathname = usePathname();
  const locale = pathname?.startsWith("/es") ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.analyticsConsent;
  const consent = useSyncExternalStore<AnalyticsConsent>(
    subscribeAnalyticsConsent,
    getAnalyticsConsent,
    () => null
  );

  function choose(value: Exclude<AnalyticsConsent, null>) {
    setAnalyticsConsent(value);
  }

  if (consent !== null) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-[100] rounded-2xl border border-zinc-200 bg-white p-3 sm:inset-x-auto sm:left-1/2 sm:w-[min(92vw,640px)] sm:-translate-x-1/2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={`/${locale}/privacy`}
          className="text-sm font-semibold leading-6 text-zinc-800 underline-offset-4 hover:underline"
        >
          {copy.text}
        </Link>

        <div className="grid grid-cols-2 gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="min-h-10 rounded-full border border-[#c9e6ed] px-4 text-sm font-semibold text-[#073447] transition hover:border-[#0e7490]"
          >
            {copy.reject}
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="min-h-10 rounded-full bg-[#073447] px-4 text-sm font-semibold text-white transition hover:bg-[#0b5366]"
          >
            {copy.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
