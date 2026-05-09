import type { Metadata } from "next";
import SeoTravelGuidePage, {
  type SeoGuideData,
} from "@/components/SeoTravelGuidePage";
import { getSeoGuideAlternates } from "@/lib/seoGuideRoutes";

export const metadata: Metadata = {
  title: "Is 1000 Euro Enough for Thailand? 2026 Budget Calculator",
  description:
    "Find out whether 1000 EUR is enough for Thailand. Use a simple travel budget simulator for food, stays, transport, and activities.",
  alternates: {
    canonical: "/en/is-1000-euro-enough-thailand",
    languages: getSeoGuideAlternates("is-1000-euro-enough-thailand"),
  },
};

export const guide: SeoGuideData = {
  slug: "is-1000-euro-enough-thailand",
  eyebrow: "Thailand budget guide",
  h1: "Is 1000 Euro Enough for Thailand in 2026?",
  introQuestion:
    "If you are planning Thailand on a limited budget, the big question is: can 1000 EUR actually cover the trip?",
  introAnswer:
    "The short answer: it can work for a lean trip, but the details matter. Let us break it down.",
  monthlyLabel: "Months",
  breakdownTitle: "Typical monthly costs in Thailand",
  breakdownIntro:
    "Thailand can be very budget-friendly, especially outside peak tourist areas. Islands, nightlife, and frequent moves are what usually push spending higher.",
  costs: [
    {
      label: "Accommodation",
      low: 350,
      high: 700,
      note: "Hostels and simple guesthouses keep this low. Islands and private rooms raise it.",
    },
    {
      label: "Food",
      low: 200,
      high: 400,
      note: "Street food is affordable. Western food, delivery, and cafes change the picture.",
    },
    {
      label: "Transport",
      low: 80,
      high: 250,
      note: "Local transport is cheap; flights, ferries, and moving often increase the total.",
    },
    {
      label: "Activities",
      low: 150,
      high: 350,
      note: "Tours, diving, nightlife, and island hopping are the main budget risks.",
    },
  ],
  simulatorTitle: "Try your own Thailand budget simulation",
  simulatorIntro:
    "Set your own accommodation, food, transport, activities, travelers, and margin to see if 1000 EUR is realistic.",
  realityTitle: "Reality check",
  realityText:
    "Most people underestimate their spending. If you go out often, visit islands, take tours, or move frequently, your budget can increase by 20-30%.",
  ctaTitle: "Do not guess the budget",
  ctaText:
    "Tripilot lets you simulate the plan, save it as a trip, then track whether real spending is drifting from the forecast.",
  ctaLabel: "Simulate your trip now",
  relatedTitle: "Related budget guides",
  faq: [
    {
      question: "Is 1000 EUR enough for a month in Thailand?",
      answer:
        "It can be enough for a lean traveler staying in simple accommodation, eating local food, and limiting paid tours.",
    },
    {
      question: "What makes Thailand expensive?",
      answer:
        "Islands, nightlife, diving, private rooms, and moving around too much are the main reasons budgets go over.",
    },
    {
      question: "Should I include flights in the 1000 EUR?",
      answer:
        "Usually no. Long-haul flights can consume most of that amount, so track flights separately from daily trip spending.",
    },
  ],
  es: {
    eyebrow: "Guía de presupuesto de Tailandia",
    h1: "¿Bastan 1000 euros para Tailandia en 2026?",
    introQuestion:
      "Si estás preparando Tailandia con presupuesto limitado, la gran pregunta es: ¿1000 EUR pueden cubrir realmente el viaje?",
    introAnswer:
      "La respuesta corta: puede funcionar para un viaje ajustado, pero los detalles importan. Vamos a desglosarlo.",
    monthlyLabel: "Meses",
    breakdownTitle: "Costes mensuales típicos en Tailandia",
    breakdownIntro:
      "Tailandia puede ser muy asequible, sobre todo fuera de las zonas más turísticas. Islas, vida nocturna y cambios frecuentes de destino suelen elevar el gasto.",
    costs: [
      {
        label: "Alojamiento",
        low: 350,
        high: 700,
        note: "Hostels y guesthouses sencillas mantienen el coste bajo. Islas y habitaciones privadas lo suben.",
      },
      {
        label: "Comida",
        low: 200,
        high: 400,
        note: "La comida callejera es asequible. Comida occidental, delivery y cafeterías cambian el cálculo.",
      },
      {
        label: "Transporte",
        low: 80,
        high: 250,
        note: "El transporte local es barato; vuelos, ferris y moverse a menudo aumentan el total.",
      },
      {
        label: "Actividades",
        low: 150,
        high: 350,
        note: "Tours, buceo, vida nocturna e island hopping son los principales riesgos del presupuesto.",
      },
    ],
    simulatorTitle: "Prueba tu presupuesto para Tailandia",
    simulatorIntro:
      "Ajusta alojamiento, comida, transporte, actividades, viajeros y margen para ver si 1000 EUR son realistas.",
    realityTitle: "Reality check",
    realityText:
      "La mayoría de personas subestima el gasto. Si sales a menudo, visitas islas, haces tours o te mueves con frecuencia, el presupuesto puede subir un 20-30%.",
    ctaTitle: "No adivines el presupuesto",
    ctaText:
      "Tripilot te permite simular el plan, guardarlo como viaje y controlar si el gasto real se está desviando.",
    ctaLabel: "Simula tu viaje ahora",
    relatedTitle: "Guías de presupuesto relacionadas",
    faq: [
      {
        question: "¿1000 EUR bastan para un mes en Tailandia?",
        answer:
          "Pueden bastar para un viajero ajustado que duerme en alojamientos sencillos, come local y limita los tours de pago.",
      },
      {
        question: "¿Qué hace que Tailandia se encarezca?",
        answer:
          "Islas, vida nocturna, buceo, habitaciones privadas y moverse demasiado son las causas principales de exceso.",
      },
      {
        question: "¿Debería incluir los vuelos en los 1000 EUR?",
        answer:
          "Normalmente no. Los vuelos de larga distancia pueden consumir casi todo ese importe, así que conviene separarlos del gasto diario.",
      },
    ],
  },
  defaultMonths: 1,
  defaultTravelers: 1,
  defaultBuffer: 15,
};

export default function ThailandBudgetPage() {
  return <SeoTravelGuidePage guide={guide} />;
}
