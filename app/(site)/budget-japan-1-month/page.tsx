import type { Metadata } from "next";
import SeoTravelGuidePage, {
  type SeoGuideData,
} from "@/components/SeoTravelGuidePage";
import { getSeoGuideAlternates } from "@/lib/seoGuideRoutes";

export const metadata: Metadata = {
  title: "Japan 1 Month Budget 2026 - Travel Budget Calculator",
  description:
    "Plan a realistic one month Japan budget. Estimate accommodation, food, transport, activities, and daily spending with Tripilot.",
  alternates: {
    canonical: "/en/budget-japan-1-month",
    languages: getSeoGuideAlternates("budget-japan-1-month"),
  },
};

export const guide: SeoGuideData = {
  slug: "budget-japan-1-month",
  eyebrow: "Japan budget guide",
  h1: "Budget for Japan for 1 Month (2026): What should you expect?",
  introQuestion:
    "If you are planning a month in Japan, the biggest question is: how much money should you set aside before booking?",
  introAnswer:
    "Here is a practical breakdown for a normal traveler, plus a simulator you can adjust.",
  monthlyLabel: "Months",
  breakdownTitle: "One month costs in Japan",
  breakdownIntro:
    "Japan is not impossible on a budget, but transport and accommodation can move the total fast. The longer you stay in major cities, the more important tracking becomes.",
  costs: [
    {
      label: "Accommodation",
      low: 900,
      high: 1800,
      note: "Hostels and simple business hotels lower the budget. Tokyo and Kyoto increase it.",
    },
    {
      label: "Food",
      low: 450,
      high: 800,
      note: "Convenience stores and casual restaurants are efficient. Specialty meals and cafes add up.",
    },
    {
      label: "Transport",
      low: 300,
      high: 700,
      note: "Local transit is manageable; intercity trains are the major variable.",
    },
    {
      label: "Activities",
      low: 250,
      high: 600,
      note: "Museums, temples, day trips, experiences, and shopping can change the total quickly.",
    },
  ],
  simulatorTitle: "Try your own Japan budget simulation",
  simulatorIntro:
    "Use this calculator to adjust your own accommodation, food, transport, activities, travelers, and margin.",
  realityTitle: "Reality check",
  realityText:
    "Most travelers underestimate transport and small daily purchases in Japan. If you move city every few days or book late, your budget can increase by 20-30%.",
  ctaTitle: "Turn the estimate into a real trip budget",
  ctaText:
    "Tripilot helps you start with a forecast, then compare it against bookings and real expenses while you travel.",
  ctaLabel: "Simulate your trip now",
  relatedTitle: "Related budget guides",
  faq: [
    {
      question: "How much should I budget for one month in Japan?",
      answer:
        "A normal traveler often lands around 2200-3900 EUR before flights, depending on accommodation and intercity transport.",
    },
    {
      question: "Is Japan expensive for food?",
      answer:
        "Food can be controlled. The bigger budget risks are accommodation, trains, shopping, and activities.",
    },
    {
      question: "Should I add a safety margin?",
      answer:
        "Yes. A 10-20% margin is sensible because transport, luggage, and last-minute bookings can surprise you.",
    },
  ],
  es: {
    eyebrow: "Guía de presupuesto de Japón",
    h1: "Presupuesto para Japón durante 1 mes (2026): ¿qué deberías esperar?",
    introQuestion:
      "Si estás preparando un mes en Japón, la gran pregunta es: ¿cuánto dinero deberías reservar antes de comprar nada?",
    introAnswer:
      "Aquí tienes un desglose práctico para un viajero normal, más un simulador que puedes ajustar.",
    monthlyLabel: "Meses",
    breakdownTitle: "Costes de un mes en Japón",
    breakdownIntro:
      "Japón no es imposible con presupuesto ajustado, pero transporte y alojamiento pueden mover el total muy rápido. Cuantos más días pases en ciudades grandes, más importante es controlar el gasto.",
    costs: [
      {
        label: "Alojamiento",
        low: 900,
        high: 1800,
        note: "Hostels y hoteles de negocios sencillos bajan el presupuesto. Tokio y Kioto lo suben.",
      },
      {
        label: "Comida",
        low: 450,
        high: 800,
        note: "Konbinis y restaurantes casuales son eficientes. Comidas especiales y cafeterías suman rápido.",
      },
      {
        label: "Transporte",
        low: 300,
        high: 700,
        note: "El transporte local es manejable; los trenes entre ciudades son la gran variable.",
      },
      {
        label: "Actividades",
        low: 250,
        high: 600,
        note: "Museos, templos, excursiones, experiencias y compras pueden cambiar el total enseguida.",
      },
    ],
    simulatorTitle: "Prueba tu presupuesto para Japón",
    simulatorIntro:
      "Ajusta alojamiento, comida, transporte, actividades, viajeros y margen para ver tu propia estimación.",
    realityTitle: "Reality check",
    realityText:
      "Muchos viajeros subestiman el transporte y las compras pequeñas en Japón. Si cambias de ciudad cada pocos días o reservas tarde, el presupuesto puede subir un 20-30%.",
    ctaTitle: "Convierte la estimación en un presupuesto real",
    ctaText:
      "Tripilot te ayuda a empezar con una previsión y compararla después con reservas y gastos reales durante el viaje.",
    ctaLabel: "Simula tu viaje ahora",
    relatedTitle: "Guías de presupuesto relacionadas",
    faq: [
      {
        question: "¿Cuánto debería presupuestar para un mes en Japón?",
        answer:
          "Un viajero normal suele moverse entre 2200 y 3900 EUR antes de vuelos, según alojamiento y transporte entre ciudades.",
      },
      {
        question: "¿Japón es caro para comer?",
        answer:
          "La comida se puede controlar. Los mayores riesgos suelen ser alojamiento, trenes, compras y actividades.",
      },
      {
        question: "¿Debería añadir margen de seguridad?",
        answer:
          "Sí. Un margen del 10-20% tiene sentido porque transporte, equipaje y reservas de última hora pueden sorprender.",
      },
    ],
  },
  defaultMonths: 1,
  defaultTravelers: 1,
  defaultBuffer: 15,
};

export default function BudgetJapanOneMonthPage() {
  return <SeoTravelGuidePage guide={guide} />;
}
