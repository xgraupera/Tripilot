import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePageClient from "./HomePageClient";
import { supportedLocales } from "@/i18n/locales";

type PageProps = {
  params: Promise<{ locale: string }>;
};

const homeMetadata = {
  es: {
    title: "Tripilot | Simulador de presupuesto de viaje con IA",
    description:
      "Calcula si puedes permitirte tu próximo viaje antes de reservar. Estima vuelos, alojamiento, comida y transporte, guarda el plan y controla tus gastos.",
    keywords: [
      "simulador presupuesto viaje",
      "calculadora presupuesto viaje",
      "planificador de viajes",
      "app gastos viaje",
      "control gastos viaje",
      "presupuesto vacaciones",
      "viajar sin pasarse de presupuesto",
      "Tripilot",
    ],
    openGraphLocale: "es_ES",
    alternateLocale: "en_US",
  },
  en: {
    title: "Tripilot | AI Travel Budget Simulator",
    description:
      "Check if you can afford your next trip before booking. Estimate flights, stays, food and transport, save the plan, and track spending with Tripilot.",
    keywords: [
      "travel budget simulator",
      "trip budget calculator",
      "travel planner",
      "travel expense tracker",
      "vacation budget planner",
      "trip cost estimator",
      "travel budget app",
      "Tripilot",
    ],
    openGraphLocale: "en_US",
    alternateLocale: "es_ES",
  },
} satisfies Record<
  "es" | "en",
  {
    title: string;
    description: string;
    keywords: string[];
    openGraphLocale: string;
    alternateLocale: string;
  }
>;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale: requestedLocale } = await params;

  if (!supportedLocales.includes(requestedLocale)) {
    notFound();
  }

  const locale = requestedLocale === "es" ? "es" : "en";
  const copy = homeMetadata[locale];
  const url = `/${locale}`;

  return {
    applicationName: "Tripilot",
    category: "travel planning",
    title: {
      absolute: copy.title,
    },
    description: copy.description,
    keywords: copy.keywords,
    alternates: {
      canonical: url,
      languages: {
        es: "/es",
        en: "/en",
        "x-default": "/en",
      },
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url,
      siteName: "Tripilot",
      locale: copy.openGraphLocale,
      alternateLocale: copy.alternateLocale,
      type: "website",
      images: [
        {
          url: "/dashboard.png",
          width: 1663,
          height: 811,
          alt:
            locale === "es"
              ? "Tripilot, simulador y control de presupuesto de viaje"
              : "Tripilot travel budget simulator and spending tracker",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: ["/dashboard.png"],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

export default function HomePage() {
  return <HomePageClient />;
}
