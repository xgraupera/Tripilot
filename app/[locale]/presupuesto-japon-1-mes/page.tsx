import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import { guide } from "@/app/(site)/budget-japan-1-month/page";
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
    title: "Presupuesto para Japón 1 mes 2026 - Calculadora de viaje",
    description:
      "Planifica un presupuesto realista para un mes en Japón. Estima alojamiento, comida, transporte, actividades y gasto diario con Tripilot.",
    alternates: {
      canonical: getSeoGuidePath("es", guide.slug),
      languages: getSeoGuideAlternates(guide.slug),
    },
  };
}

export default async function PresupuestoJaponPage({ params }: PageProps) {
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
