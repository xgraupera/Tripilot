import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import { guide } from "@/app/(site)/cost-of-living-bali/page";
import {
  getSeoGuideAlternates,
  getSeoGuidePath,
} from "@/lib/seoGuideRoutes";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Coste de vida en Bali 2026 - Calculadora de presupuesto",
    description:
      "Descubre cuánto necesitas para vivir en Bali. Usa el simulador de presupuesto de Tripilot para planificar sin quedarte sin dinero.",
    alternates: {
      canonical: getSeoGuidePath("es", guide.slug),
      languages: getSeoGuideAlternates(guide.slug),
    },
  };
}

export default async function CosteDeVidaBaliPage({ params }: PageProps) {
  const { locale } = await params;
  if (locale !== "es") notFound();

  return (
    <SeoTravelGuidePage
      guide={guide}
      initialLocale="es"
      includeFooter={false}
    />
  );
}
