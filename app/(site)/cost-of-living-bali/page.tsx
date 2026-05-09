import type { Metadata } from "next";
import SeoTravelGuidePage, {
  type SeoGuideData,
} from "@/components/SeoTravelGuidePage";
import { getSeoGuideAlternates } from "@/lib/seoGuideRoutes";

export const metadata: Metadata = {
  title: "Cost of Living in Bali 2026 - Budget Calculator",
  description:
    "Discover how much you need to live in Bali. Use our budget simulator to plan your trip and avoid running out of money.",
  alternates: {
    canonical: "/en/cost-of-living-bali",
    languages: getSeoGuideAlternates("cost-of-living-bali"),
  },
};

export const guide: SeoGuideData = {
  slug: "cost-of-living-bali",
  eyebrow: "Bali budget guide",
  h1: "Cost of Living in Bali (2026): How much do you really need?",
  introQuestion:
    "If you are planning to live in Bali for a few months, the biggest question is: how much money do you actually need?",
  introAnswer: "Let us break it down, then you can test your own budget below.",
  monthlyLabel: "Months",
  breakdownTitle: "Monthly costs in Bali",
  breakdownIntro:
    "Bali can be affordable, but the final number depends heavily on rent, how often you eat out, and how much you move around the island.",
  costs: [
    {
      label: "Rent",
      low: 400,
      high: 800,
      note: "A room or modest apartment is cheaper inland; villas and Canggu/Seminyak push this higher.",
    },
    {
      label: "Food",
      low: 200,
      high: 400,
      note: "Local warungs keep costs low. Cafes, brunches, and delivery add up quickly.",
    },
    {
      label: "Transport",
      low: 50,
      high: 100,
      note: "Scooter rental and fuel are usually the baseline for longer stays.",
    },
    {
      label: "Leisure",
      low: 150,
      high: 300,
      note: "Yoga, gyms, coworking, beach clubs, and weekend trips are the swing factor.",
    },
  ],
  simulatorTitle: "Try your own Bali budget simulation",
  simulatorIntro:
    "Adjust rent, food, transport, leisure, travelers, and safety margin to see a realistic total before you commit.",
  realityTitle: "Reality check",
  realityText:
    "Most people underestimate their spending. If you go out often, work from cafes, or move between areas, your budget can increase by 20-30%. Always leave a margin for visa runs, deposits, health, and unplanned transport.",
  ctaTitle: "Plan the trip before the money gets fuzzy",
  ctaText:
    "Tripilot lets you simulate first, then turn that estimate into a live trip budget with expenses and alerts.",
  ctaLabel: "Simulate your trip now",
  relatedTitle: "Related budget guides",
  faq: [
    {
      question: "Is Bali still cheap in 2026?",
      answer:
        "It can be, but only if you control rent and lifestyle. A cafe-heavy lifestyle costs much more than a local routine.",
    },
    {
      question: "Can I live in Bali on 1000 EUR a month?",
      answer:
        "Possible for a lean lifestyle, but tight if rent is high or you go out often. A safer estimate is usually above 1200 EUR.",
    },
    {
      question: "What is the biggest hidden cost?",
      answer:
        "Leisure and short-distance transport. Small daily choices are usually what break the budget.",
    },
  ],
  es: {
    eyebrow: "Guía de presupuesto de Bali",
    h1: "Coste de vida en Bali (2026): ¿cuánto necesitas realmente?",
    introQuestion:
      "Si estás pensando en vivir en Bali durante unos meses, la gran pregunta es: ¿cuánto dinero necesitas de verdad?",
    introAnswer:
      "Vamos a desglosarlo y después puedes probar tu propio presupuesto en el simulador.",
    monthlyLabel: "Meses",
    breakdownTitle: "Costes mensuales en Bali",
    breakdownIntro:
      "Bali puede ser asequible, pero el coste final depende mucho del alojamiento, de cuánto comes fuera y de cuánto te mueves por la isla.",
    costs: [
      {
        label: "Alquiler",
        low: 400,
        high: 800,
        note: "Una habitación o apartamento sencillo baja el coste; villas y zonas como Canggu o Seminyak lo suben.",
      },
      {
        label: "Comida",
        low: 200,
        high: 400,
        note: "Los warungs locales ayudan a controlar el gasto. Cafeterías, brunch y delivery suman rápido.",
      },
      {
        label: "Transporte",
        low: 50,
        high: 100,
        note: "El alquiler de moto y combustible suele ser la base para estancias largas.",
      },
      {
        label: "Ocio",
        low: 150,
        high: 300,
        note: "Yoga, gimnasio, coworking, beach clubs y escapadas de fin de semana son el factor variable.",
      },
    ],
    simulatorTitle: "Prueba tu presupuesto para Bali",
    simulatorIntro:
      "Ajusta alquiler, comida, transporte, ocio, viajeros y margen de seguridad para ver un total realista antes de decidir.",
    realityTitle: "Reality check",
    realityText:
      "La mayoría de personas subestima el gasto. Si sales a menudo, trabajas desde cafeterías o cambias de zona, el presupuesto puede subir un 20-30%. Deja margen para visados, depósitos, salud y transporte inesperado.",
    ctaTitle: "Planifica antes de que el dinero se vuelva difuso",
    ctaText:
      "Tripilot te permite simular primero y convertir esa estimación en un presupuesto vivo con gastos y alertas.",
    ctaLabel: "Simula tu viaje ahora",
    relatedTitle: "Guías de presupuesto relacionadas",
    faq: [
      {
        question: "¿Bali sigue siendo barato en 2026?",
        answer:
          "Puede serlo si controlas alojamiento y estilo de vida. Una rutina de cafeterías cuesta mucho más que una vida local sencilla.",
      },
      {
        question: "¿Puedo vivir en Bali con 1000 EUR al mes?",
        answer:
          "Es posible con un estilo de vida ajustado, pero queda justo si el alquiler es alto o sales a menudo. Una cifra más cómoda suele superar los 1200 EUR.",
      },
      {
        question: "¿Cuál es el mayor coste oculto?",
        answer:
          "El ocio y el transporte corto. Las pequeñas decisiones diarias son las que suelen romper el presupuesto.",
      },
    ],
  },
  defaultMonths: 3,
  defaultTravelers: 1,
  defaultBuffer: 20,
};

export default function CostOfLivingBaliPage() {
  return <SeoTravelGuidePage guide={guide} />;
}
