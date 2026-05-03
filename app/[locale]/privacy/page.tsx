"use client";

import NavBar from "@/components/NavBar";
import { SessionProvider } from "next-auth/react";
import { useParams } from "next/navigation";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

export default function PrivacyPolicyPage() {
  const params = useParams<{ locale: string }>();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.privacyPage;

  return (
    <SessionProvider>
      <NavBar />
      <main className="min-h-screen bg-zinc-50 px-6 pt-28 pb-16 text-black">
        <section className="mx-auto max-w-3xl space-y-6 rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
          <h1 className="text-center text-4xl font-extrabold">
            {copy.title}
          </h1>
          <p className="text-justify leading-7 text-zinc-700">{copy.intro}</p>

          {copy.sections.map((section) => (
            <div key={section.title} className="space-y-2">
              <h2 className="text-2xl font-bold">{section.title}</h2>
              <p className="text-justify leading-7 text-zinc-700">
                {section.text}
              </p>
            </div>
          ))}

          <p className="pt-4 text-center text-sm text-zinc-500">
            {copy.updated}
          </p>
        </section>
      </main>
    </SessionProvider>
  );
}
