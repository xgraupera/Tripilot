"use client";

import { useParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import PublicPageFrame from "@/components/PublicPageFrame";
import AnalyticsPreferences from "@/components/AnalyticsPreferences";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

export default function PrivacyPolicyPage() {
  const params = useParams<{ locale: string }>();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.privacyPage;

  return (
    <PublicPageFrame
      eyebrow={t.privacyPolicy}
      title={copy.title}
      intro={copy.intro}
      aside={
        <div>
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-black">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
            Tripilot
          </p>
          <p className="mt-4 text-sm leading-7 text-zinc-300">
            {copy.updated}
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        {copy.sections.map((section) => (
          <section
            key={section.title}
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5"
          >
            <h2 className="text-lg font-bold text-black">{section.title}</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-600">
              {section.text}
            </p>
          </section>
        ))}
        <AnalyticsPreferences copy={copy.analyticsPreferences} />
      </div>
    </PublicPageFrame>
  );
}
