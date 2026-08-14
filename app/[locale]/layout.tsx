import type { ReactNode } from "react";
import FooterBar from "@/components/FooterBar";
import { FeedbackHost } from "@/components/ui/feedback";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { supportedLocales } from "@/i18n/locales";
import { notFound } from "next/navigation";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!supportedLocales.includes(locale)) {
    notFound();
  }
  return (
    <div className="tripilot-app-shell flex min-h-screen w-full min-w-0 max-w-full flex-col overflow-x-hidden bg-[#073447] font-sans">
      <main
        className="
          w-full
          max-w-full
          min-w-0
          flex-1
          overflow-x-hidden
          bg-[#073447]
          pt-[env(safe-area-inset-top)]
          pb-[env(safe-area-inset-bottom)]
          pb-20
        "
      >
        {children}
      </main>

      <FooterBar />
      <div
        aria-hidden="true"
        className="h-[max(2rem,env(safe-area-inset-bottom))] shrink-0 bg-[#073447]"
      />
      <FeedbackHost />
      <SpeedInsights />
    </div>
  );
}
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  return {
    title:
      locale === "es"
        ? "Tripilot - Planificador de viajes"
        : "Tripilot - Travel Planner",
    robots: {
      index: true,
      follow: true,
    },
  };
}
