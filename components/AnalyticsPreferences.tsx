"use client";

import { useSyncExternalStore } from "react";
import {
  ANALYTICS_CONSENT_EVENT,
  getAnalyticsConsent,
  setAnalyticsConsent,
  type AnalyticsConsent,
} from "@/lib/analytics";

type AnalyticsPreferencesCopy = {
  title: string;
  text: string;
  current: string;
  accepted: string;
  rejected: string;
  notSet: string;
  accept: string;
  reject: string;
};

function subscribeAnalyticsConsent(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(ANALYTICS_CONSENT_EVENT, callback);
  return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, callback);
}

export default function AnalyticsPreferences({
  copy,
}: {
  copy: AnalyticsPreferencesCopy;
}) {
  const consent = useSyncExternalStore<AnalyticsConsent>(
    subscribeAnalyticsConsent,
    getAnalyticsConsent,
    () => null
  );

  function choose(value: Exclude<AnalyticsConsent, null>) {
    setAnalyticsConsent(value);
  }

  const status =
    consent === "accepted"
      ? copy.accepted
      : consent === "rejected"
        ? copy.rejected
        : copy.notSet;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
      <h2 className="text-lg font-bold text-black">{copy.title}</h2>
      <p className="mt-3 text-sm leading-7 text-zinc-600">{copy.text}</p>
      <p className="mt-4 text-sm font-semibold text-zinc-800">
        {copy.current}: {status}
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => choose("accepted")}
          className="min-h-11 rounded-full bg-[#073447] px-5 text-sm font-semibold text-white transition hover:bg-[#0b5366]"
        >
          {copy.accept}
        </button>
        <button
          type="button"
          onClick={() => choose("rejected")}
          className="min-h-11 rounded-full border border-[#c9e6ed] px-5 text-sm font-semibold text-[#073447] transition hover:border-[#0e7490]"
        >
          {copy.reject}
        </button>
      </div>
    </section>
  );
}
