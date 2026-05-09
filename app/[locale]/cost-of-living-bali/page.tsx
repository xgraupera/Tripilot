import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import { guide } from "@/app/(site)/cost-of-living-bali/page";
import {
  getSeoGuideAlternates,
  getSeoGuidePath,
} from "@/lib/seoGuideRoutes";
import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const isEs = locale === "es";
  const canonical = isEs
    ? getSeoGuidePath("es", guide.slug)
    : getSeoGuidePath("en", guide.slug);

  return {
    title: isEs
      ? "Coste de vida en Bali 2026 - Calculadora de presupuesto"
      : "Cost of Living in Bali 2026 - Budget Calculator",
    description: isEs
      ? "Descubre cuánto necesitas para vivir en Bali. Usa el simulador de presupuesto de Tripilot para planificar sin quedarte sin dinero."
      : "Discover how much you need to live in Bali. Use our budget simulator to plan your trip and avoid running out of money.",
    alternates: {
      canonical,
      languages: getSeoGuideAlternates(guide.slug),
    },
  };
}

export default async function CostOfLivingBaliLocalePage({
  params,
}: PageProps) {
  const { locale } = await params;
  if (locale === "es") redirect(getSeoGuidePath("es", guide.slug));

  return (
    <SeoTravelGuidePage
      guide={guide}
      initialLocale={locale === "es" ? "es" : "en"}
      includeFooter={false}
    />
  );
}
