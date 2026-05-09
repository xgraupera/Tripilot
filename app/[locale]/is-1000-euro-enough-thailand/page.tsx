import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import { guide } from "@/app/(site)/is-1000-euro-enough-thailand/page";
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
      ? "¿Bastan 1000 euros para Tailandia? Calculadora 2026"
      : "Is 1000 Euro Enough for Thailand? 2026 Budget Calculator",
    description: isEs
      ? "Comprueba si 1000 EUR bastan para Tailandia. Usa un simulador sencillo para alojamiento, comida, transporte y actividades."
      : "Find out whether 1000 EUR is enough for Thailand. Use a simple travel budget simulator for food, stays, transport, and activities.",
    alternates: {
      canonical,
      languages: getSeoGuideAlternates(guide.slug),
    },
  };
}

export default async function ThailandBudgetLocalePage({ params }: PageProps) {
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
