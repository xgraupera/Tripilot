import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import { guide } from "@/app/(site)/budget-japan-1-month/page";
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
      ? "Presupuesto para Japón 1 mes 2026 - Calculadora de viaje"
      : "Japan 1 Month Budget 2026 - Travel Budget Calculator",
    description: isEs
      ? "Planifica un presupuesto realista para un mes en Japón. Estima alojamiento, comida, transporte, actividades y gasto diario con Tripilot."
      : "Plan a realistic one month Japan budget. Estimate accommodation, food, transport, activities, and daily spending with Tripilot.",
    alternates: {
      canonical,
      languages: getSeoGuideAlternates(guide.slug),
    },
  };
}

export default async function BudgetJapanOneMonthLocalePage({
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
