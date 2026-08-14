import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SeoGuidesIndexPage from "@/components/SeoGuidesIndexPage";
import {
  getGuidesIndexPath,
  type SeoLocale,
} from "@/lib/seoGuideRoutes";

type PageProps = {
  params: Promise<{ locale: string }>;
};

function getLocale(locale: string): SeoLocale | null {
  return locale === "en" || locale === "es" ? locale : null;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = getLocale(rawLocale);
  if (!locale) notFound();

  return {
    title:
      locale === "es"
        ? "Guías de presupuesto de viaje - Tripilot"
        : "Trip Budget Guides - Tripilot",
    description:
      locale === "es"
        ? "Guías de coste de vida, presupuestos mensuales y comprobaciones de destino para planificar viajes con Tripilot."
        : "Cost of living guides, one-month travel budgets, and destination reality checks for planning trips with Tripilot.",
    robots: {
      index: true,
      follow: true,
    },
    alternates: {
      canonical: getGuidesIndexPath(locale),
      languages: {
        en: getGuidesIndexPath("en"),
        es: getGuidesIndexPath("es"),
        "x-default": getGuidesIndexPath("en"),
      },
    },
  };
}

export default async function GuidesPage({ params }: PageProps) {
  const { locale: rawLocale } = await params;
  const locale = getLocale(rawLocale);
  if (!locale) notFound();

  if (locale === "es") redirect(getGuidesIndexPath("es"));

  return <SeoGuidesIndexPage locale="en" />;
}
