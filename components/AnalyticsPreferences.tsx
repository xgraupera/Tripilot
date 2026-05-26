"use client";

import { useEffect, useState } from "react";
import {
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

export default function AnalyticsPreferences({
  copy,
}: {
  copy: AnalyticsPreferencesCopy;
}) {
  const [consent, setConsent] = useState<AnalyticsConsent>(null);

  useEffect(() => {
    setConsent(getAnalyticsConsent());
  }, []);

  function choose(value: Exclude<AnalyticsConsent, null>) {
    setAnalyticsConsent(value);
    setConsent(value);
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
          className="min-h-11 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          {copy.accept}
        </button>
        <button
          type="button"
          onClick={() => choose("rejected")}
          className="min-h-11 rounded-full border border-zinc-300 px-5 text-sm font-semibold text-zinc-800 transition hover:border-black"
        >
          {copy.reject}
        </button>
      </div>
    </section>
  );
}
