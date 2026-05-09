import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import { guide } from "@/app/(site)/is-1000-euro-enough-thailand/page";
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
    title: "¿Bastan 1000 euros para Tailandia? Calculadora 2026",
    description:
      "Comprueba si 1000 EUR bastan para Tailandia. Usa un simulador sencillo para alojamiento, comida, transporte y actividades.",
    alternates: {
      canonical: getSeoGuidePath("es", guide.slug),
      languages: getSeoGuideAlternates(guide.slug),
    },
  };
}

export default async function MilEurosTailandiaPage({ params }: PageProps) {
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
