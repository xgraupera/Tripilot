"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Calculator,
  CircleCheck,
  Gauge,
  Plane,
  WalletCards,
} from "lucide-react";
import FooterBar from "@/components/FooterBar";
import { getSeoGuidePath } from "@/lib/seoGuideRoutes";
import { getSeoGuideVisual } from "@/lib/seoGuideVisuals";

type Locale = "en" | "es";

type CostItem = {
  label: string;
  low: number;
  high: number;
  note?: string;
};

type FaqItem = {
  question: string;
  answer: string;
};

type GuideContent = {
  eyebrow: string;
  h1: string;
  introQuestion: string;
  introAnswer: string;
  monthlyLabel: string;
  breakdownTitle: string;
  breakdownIntro: string;
  costs: CostItem[];
  simulatorTitle: string;
  simulatorIntro: string;
  realityTitle: string;
  realityText: string;
  ctaTitle: string;
  ctaText: string;
  ctaLabel: string;
  relatedTitle: string;
  faq: FaqItem[];
};

export type SeoGuideData = GuideContent & {
  slug: string;
  defaultMonths: number;
  defaultTravelers: number;
  defaultBuffer: number;
  es?: GuideContent;
};

const ui = {
  en: {
    about: "About us",
    contact: "Contact",
    loginButton: "Log in",
    typicalBudget: "Typical budget",
    startingPoint:
      "Use this as a starting point, then run the simulator below with your own assumptions.",
    breakdown: "Breakdown",
    trySimulation: "Try your own budget simulation",
    travelers: "Travelers",
    safetyMargin: "Safety margin (%)",
    estimatedTotal: "Estimated total",
    dailyPerson: "Daily/person",
    status: "Status",
    quickAnswers: "Quick answers",
    quickAnswersText:
      "These numbers are estimates. The best budget is the one you can update once bookings and real expenses start coming in.",
    lean: "Lean",
    realistic: "Realistic",
    comfortable: "Comfortable",
    exampleBudgets: "Example budgets",
    exampleBudgetsText:
      "Use these as realistic scenarios, not promises. Your dates, neighborhood, route, and booking timing can move the final number quickly.",
    backpacker: "Backpacker",
    nomad: "Digital nomad",
    hiddenCosts: "Hidden costs travelers miss",
    hiddenCostsText:
      "These are the small costs that usually make a budget feel wrong once the trip starts.",
    comparison: "Comparison",
    realScenarios: "Real scenarios",
    whyBudgetsFail: "Why budgets fail",
    ctaSimulator: "Run the simulator with your own numbers",
  },
  es: {
    about: "Sobre nosotros",
    contact: "Contacto",
    loginButton: "Entrar",
    typicalBudget: "Presupuesto típico",
    startingPoint:
      "Úsalo como punto de partida y ajusta después el simulador con tus propios supuestos.",
    breakdown: "Desglose",
    trySimulation: "Prueba tu propia simulación",
    travelers: "Viajeros",
    safetyMargin: "Margen de seguridad (%)",
    estimatedTotal: "Total estimado",
    dailyPerson: "Diario/persona",
    status: "Estado",
    quickAnswers: "Respuestas rápidas",
    quickAnswersText:
      "Estas cifras son estimaciones. El mejor presupuesto es el que puedes actualizar cuando llegan reservas y gastos reales.",
    lean: "Ajustado",
    realistic: "Realista",
    comfortable: "Cómodo",
    exampleBudgets: "Ejemplos de presupuesto",
    exampleBudgetsText:
      "Úsalos como escenarios realistas, no como promesas. Tus fechas, zona, ruta y momento de reserva pueden mover mucho el total.",
    backpacker: "Mochilero",
    nomad: "Nómada digital",
    hiddenCosts: "Costes ocultos que se suelen olvidar",
    hiddenCostsText:
      "Estos son los gastos pequeños que suelen hacer que el presupuesto deje de cuadrar durante el viaje.",
    comparison: "Comparativa",
    realScenarios: "Escenarios reales",
    whyBudgetsFail: "Por qué fallan los presupuestos",
    ctaSimulator: "Prueba el simulador con tus cifras",
  },
} satisfies Record<Locale, Record<string, string>>;

const relatedGuides = {
  en: [
    {
      slug: "cost-of-living-bali",
      title: "Cost of Living in Bali",
      text: "Monthly costs for rent, food, transport, and leisure.",
    },
    {
      slug: "budget-japan-1-month",
      title: "Japan 1 Month Budget",
      text: "A realistic month-long Japan travel budget.",
    },
    {
      slug: "is-1000-euro-enough-thailand",
      title: "Is 1000 Euro Enough for Thailand?",
      text: "Check if a 1000 EUR Thailand budget can work.",
    },
    {
      slug: "cost-of-living-lisbon",
      title: "Cost of Living in Lisbon",
      text: "Monthly costs for rent, food, transport, and leisure.",
    },
    {
      slug: "cost-of-living-vietnam",
      title: "Cost of Living in Vietnam",
      text: "Realistic monthly costs across housing, food, and transport.",
    },
    {
      slug: "cost-of-living-mexico-city",
      title: "Cost of Living in Mexico City",
      text: "Estimate CDMX rent, food, rideshares, and lifestyle costs.",
    },
    {
      slug: "budget-thailand-1-month",
      title: "Thailand 1 Month Budget",
      text: "A practical one-month Thailand budget calculator.",
    },
    {
      slug: "is-japan-expensive",
      title: "Is Japan Expensive?",
      text: "See which Japan costs matter most for your route.",
    },
    {
      slug: "cost-of-living-seoul",
      title: "Cost of Living in Seoul",
      text: "Monthly rent, food, transit, cafes, and leisure costs.",
    },
    {
      slug: "is-seoul-expensive",
      title: "Is Seoul Expensive?",
      text: "Check where Seoul budgets usually get tight.",
    },
    {
      slug: "cost-of-living-taiwan",
      title: "Cost of Living in Taiwan",
      text: "Realistic monthly costs for Taipei and smaller cities.",
    },
    {
      slug: "is-taiwan-expensive",
      title: "Is Taiwan Expensive?",
      text: "Compare Taiwan food, rent, transport, and lifestyle costs.",
    },
    {
      slug: "budget-colombia-1-month",
      title: "Colombia 1 Month Budget",
      text: "A practical one-month Colombia budget calculator.",
    },
    {
      slug: "is-bali-expensive",
      title: "Is Bali Expensive?",
      text: "See how villas, scooters, cafes, and trips affect Bali costs.",
    },
  ],
  es: [
    {
      slug: "cost-of-living-bali",
      title: "Coste de vida en Bali",
      text: "Costes mensuales de alquiler, comida, transporte y ocio.",
    },
    {
      slug: "budget-japan-1-month",
      title: "Presupuesto para un mes en Japón",
      text: "Un presupuesto realista para viajar un mes por Japón.",
    },
    {
      slug: "is-1000-euro-enough-thailand",
      title: "¿Bastan 1000 euros para Tailandia?",
      text: "Comprueba si un presupuesto de 1000 EUR puede funcionar.",
    },
    {
      slug: "cost-of-living-lisbon",
      title: "Coste de vida en Lisboa",
      text: "Costes mensuales de alquiler, comida, transporte y ocio.",
    },
    {
      slug: "cost-of-living-vietnam",
      title: "Coste de vida en Vietnam",
      text: "Costes realistas de vivienda, comida y transporte.",
    },
    {
      slug: "cost-of-living-mexico-city",
      title: "Coste de vida en Ciudad de México",
      text: "Estima alquiler, comida, rideshares y estilo de vida en CDMX.",
    },
    {
      slug: "budget-thailand-1-month",
      title: "Presupuesto para un mes en Tailandia",
      text: "Calculadora práctica para un mes en Tailandia.",
    },
    {
      slug: "is-japan-expensive",
      title: "¿Japón es caro?",
      text: "Comprueba qué costes importan más en tu ruta por Japón.",
    },
    {
      slug: "cost-of-living-seoul",
      title: "Coste de vida en Seúl",
      text: "Alquiler, comida, transporte, cafés y ocio mensual.",
    },
    {
      slug: "is-seoul-expensive",
      title: "¿Seúl es caro?",
      text: "Comprueba dónde se ajusta el presupuesto en Seúl.",
    },
    {
      slug: "cost-of-living-taiwan",
      title: "Coste de vida en Taiwán",
      text: "Costes mensuales realistas para Taipei y ciudades medianas.",
    },
    {
      slug: "is-taiwan-expensive",
      title: "¿Taiwán es caro?",
      text: "Compara comida, alquiler, transporte y estilo de vida.",
    },
    {
      slug: "budget-colombia-1-month",
      title: "Presupuesto Colombia 1 mes",
      text: "Calculadora práctica para viajar un mes por Colombia.",
    },
    {
      slug: "is-bali-expensive",
      title: "¿Bali es caro?",
      text: "Comprueba cómo villas, scooter, cafés y excursiones afectan el coste.",
    },
  ],
} satisfies Record<
  Locale,
  Array<{ slug: string; title: string; text: string }>
>;

const destinationContext: Record<
  string,
  {
    destination: string;
    comparison: Record<Locale, string>;
    comparisonText: Record<Locale, string>;
    hiddenCosts: Record<Locale, string[]>;
    scenarios: Record<Locale, Array<{ title: string; text: string }>>;
  }
> = {
  "cost-of-living-bali": {
    destination: "Bali",
    comparison: {
      en: "Bali vs Thailand",
      es: "Bali vs Tailandia",
    },
    comparisonText: {
      en: "Bali can look cheaper on daily meals, scooters, and simple guesthouses, but popular areas such as Canggu, Seminyak, and Ubud add pressure through villas, coworking, cafes, and weekend trips. Thailand is usually easier to keep flexible because transport networks and accommodation options are broader across cities and islands.",
      es: "Bali puede parecer más barato en comidas, scooter y guesthouses sencillas, pero zonas como Canggu, Seminyak y Ubud presionan el presupuesto con villas, coworking, cafés y escapadas. Tailandia suele ser más fácil de ajustar porque ofrece más variedad de transporte y alojamiento entre ciudades e islas.",
    },
    hiddenCosts: {
      en: ["Scooter rental and fuel", "Coworking day passes", "Airport transfers", "Western-style cafes", "Weekend tours and beach clubs"],
      es: ["Alquiler de scooter y gasolina", "Pases de coworking", "Traslados al aeropuerto", "Cafés de estilo occidental", "Excursiones y beach clubs"],
    },
    scenarios: {
      en: [
        {
          title: "Can a couple live in Bali for 2000 EUR/month?",
          text: "Yes, but the plan needs discipline: simple accommodation outside the most fashionable areas, local food most days, a scooter instead of frequent taxis, and a clear cap on coworking, cafes, and day trips.",
        },
        {
          title: "Where does Bali become expensive?",
          text: "Bali becomes expensive when accommodation moves from guesthouses to private villas and when every week includes brunches, social events, and tours. Lifestyle creep is the main budget risk.",
        },
      ],
      es: [
        {
          title: "¿Puede una pareja vivir en Bali con 2000 EUR/mes?",
          text: "Sí, pero exige disciplina: alojamiento sencillo fuera de las zonas más de moda, comida local la mayoría de días, scooter en vez de taxis frecuentes y límite claro para coworking, cafés y excursiones.",
        },
        {
          title: "¿Dónde se encarece Bali?",
          text: "Bali se encarece cuando pasas de guesthouses a villas privadas y cuando cada semana incluye brunches, planes sociales y tours. El gran riesgo es que el estilo de vida suba sin darte cuenta.",
        },
      ],
    },
  },
};

function getGuideContext(slug: string) {
  return (
    destinationContext[slug] ?? {
      destination: slug
        .replace(/^cost-of-living-/, "")
        .replace(/^budget-/, "")
        .replace(/^is-/, "")
        .replace(/-1-month$/, "")
        .replace(/-expensive$/, "")
        .replace(/-/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase()),
      comparison: {
        en: "How this compares with nearby options",
        es: "Cómo se compara con destinos cercanos",
      },
      comparisonText: {
        en: "The right comparison is not only the cheapest destination. Compare flight cost, accommodation availability, internal transport, and how easy it is to keep daily habits modest. A destination with cheap meals can still become expensive if rent, transfers, or activities are hard to control.",
        es: "La comparación correcta no es solo elegir el destino más barato. Compara vuelos, disponibilidad de alojamiento, transporte interno y lo fácil que resulta mantener hábitos diarios moderados. Un destino con comida barata puede salir caro si alquiler, traslados o actividades se disparan.",
      },
      hiddenCosts: {
        en: [
          "Late accommodation bookings",
          "Airport and intercity transfers",
          "Cafes, coworking, and mobile data",
          "Weekend trips and paid activities",
          "Buffer for mistakes, changes, and emergencies",
        ],
        es: [
          "Reservas de alojamiento tardías",
          "Traslados de aeropuerto y entre ciudades",
          "Cafés, coworking y datos móviles",
          "Escapadas y actividades de pago",
          "Margen para errores, cambios y emergencias",
        ],
      },
      scenarios: {
        en: [
          {
            title: "Can you keep this destination lean?",
            text: "Usually yes, if accommodation is booked early, daily meals stay simple, and the route avoids constant city changes. The budget breaks when fixed costs are decided late and daily extras are treated as small because each one feels harmless.",
          },
          {
            title: "What should you check before booking?",
            text: "Check the accommodation total first, then transport between places, then the daily cost you can repeat comfortably. If those three numbers already use most of your money, the trip needs a larger buffer or a simpler route.",
          },
        ],
        es: [
          {
            title: "¿Puedes mantener este destino ajustado?",
            text: "Normalmente sí, si reservas alojamiento pronto, mantienes comidas sencillas y evitas cambiar de ciudad constantemente. El presupuesto se rompe cuando los costes fijos se deciden tarde y los extras diarios parecen pequeños de uno en uno.",
          },
          {
            title: "¿Qué deberías comprobar antes de reservar?",
            text: "Revisa primero el alojamiento total, después el transporte entre lugares y luego el gasto diario que puedes repetir sin sufrir. Si esos tres números ya consumen casi todo tu dinero, necesitas más margen o una ruta más simple.",
          },
        ],
      },
    }
  );
}

export default function SeoTravelGuidePage({
  guide,
  initialLocale = "en",
  includeFooter = true,
}: {
  guide: SeoGuideData;
  initialLocale?: Locale;
  includeFooter?: boolean;
}) {
  const [locale] = useState<Locale>(initialLocale);
  const [months, setMonths] = useState(guide.defaultMonths);
  const [travelers, setTravelers] = useState(guide.defaultTravelers);
  const [buffer, setBuffer] = useState(guide.defaultBuffer);
  const [values, setValues] = useState<number[]>(
    guide.costs.map((item) => Math.round((item.low + item.high) / 2))
  );

  const copy = locale === "es" && guide.es ? guide.es : guide;
  const labels = ui[locale];
  const currency = useMemo(
    () =>
      new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-IE", {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      }),
    [locale]
  );

  const result = useMemo(() => {
    const monthlyBase = values.reduce(
      (sum, value) => sum + Number(value || 0),
      0
    );
    const travelerFactor = Math.max(1, travelers * 0.78);
    const subtotal = monthlyBase * months * travelerFactor;
    const bufferValue = subtotal * (buffer / 100);
    const total = subtotal + bufferValue;
    const daily = total / Math.max(1, months * 30 * travelers);
    const highGuide =
      copy.costs.reduce((sum, item) => sum + item.high, 0) *
      months *
      travelerFactor;
    const risk =
      total <= highGuide * 0.78
        ? labels.lean
        : total <= highGuide * 1.05
          ? labels.realistic
          : labels.comfortable;

    return { subtotal, bufferValue, total, daily, risk };
  }, [buffer, copy.costs, labels, months, travelers, values]);
  const guideContext = getGuideContext(guide.slug);
  const visual = getSeoGuideVisual(guide.slug);
  const scenarioBudgets = useMemo(() => {
    const travelerFactor = Math.max(1, travelers * 0.78);
    const leanBase = copy.costs.reduce((sum, item) => sum + item.low, 0);
    const realisticBase = copy.costs.reduce(
      (sum, item) => sum + Math.round((item.low + item.high) / 2),
      0
    );
    const comfortableBase = copy.costs.reduce((sum, item) => sum + item.high, 0);

    return [
      {
        label: labels.backpacker,
        value: leanBase * months * travelerFactor * 1.08,
        text:
          locale === "es"
            ? "Alojamiento sencillo, comida local, transporte económico y pocos extras."
            : "Simple accommodation, local food, cheap transport, and few extras.",
      },
      {
        label: labels.nomad,
        value: realisticBase * months * travelerFactor * 1.15,
        text:
          locale === "es"
            ? "Más margen para cafés, coworking, ocio moderado y cambios de plan."
            : "More room for cafes, coworking, moderate leisure, and plan changes.",
      },
      {
        label: labels.comfortable,
        value: comfortableBase * months * travelerFactor * 1.18,
        text:
          locale === "es"
            ? "Alojamiento mejor, restaurantes frecuentes, tours y margen amplio."
            : "Better accommodation, frequent restaurants, tours, and a wider buffer.",
      },
    ];
  }, [copy.costs, labels, locale, months, travelers]);

  const currentRelated = relatedGuides[locale].filter(
    (item) => item.slug !== guide.slug
  );
  const homeHref = locale === "es" ? "/es" : "/en";
  const loginHref = locale === "es" ? "/es/login" : "/en/login";
  const alternateLocale = locale === "es" ? "en" : "es";
  const alternateHref = getSeoGuidePath(alternateLocale, guide.slug);

  function updateCost(index: number, value: number) {
    setValues((current) =>
      current.map((cost, currentIndex) =>
        currentIndex === index ? value : cost
      )
    );
  }

  return (
    <>
      <main className="tripilot-landing min-h-screen bg-black text-black">
        <header className="bg-black text-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 md:px-10 lg:px-12">
            <Link href={homeHref} className="flex items-center gap-3 py-3">
              <Image src="/icon.png" alt="" width={34} height={34} priority />
              <span className="text-xl font-extrabold tracking-wide md:text-2xl">
                Tripilot
              </span>
            </Link>

            <nav className="hidden items-center gap-2 text-sm font-semibold text-zinc-300 md:flex">
              <Link
                href={`${homeHref}/about`}
                className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {labels.about}
              </Link>
              <Link
                href={`${homeHref}/contact`}
                className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {labels.contact}
              </Link>
              <Link
                href={alternateHref}
                className="rounded-full border border-white/15 px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {alternateLocale.toUpperCase()}
              </Link>
              <Link
                href={loginHref}
                className="rounded-full bg-white px-4 py-2 text-black transition hover:bg-zinc-200"
              >
                {labels.loginButton}
              </Link>
            </nav>

            <nav className="ml-auto flex shrink-0 items-center gap-2 text-xs font-semibold text-zinc-200 md:hidden">
              <Link
                href={alternateHref}
                className="inline-flex h-10 min-w-10 items-center justify-center rounded-full border border-white/15 px-3 transition hover:bg-white/10 hover:text-white"
              >
                {alternateLocale.toUpperCase()}
              </Link>
              <Link
                href={loginHref}
                className="inline-flex h-10 items-center justify-center rounded-full bg-white px-4 font-bold text-black transition hover:bg-zinc-200"
              >
                {labels.loginButton}
              </Link>
            </nav>
          </div>
        </header>

        <section className="overflow-hidden bg-black px-5 pb-16 pt-8 text-white md:px-10">
          <div className="mx-auto grid min-w-0 max-w-7xl gap-10 lg:grid-cols-[0.9fr_0.55fr] lg:items-start">
            <div className="min-w-0 max-w-[21rem] sm:max-w-full">
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
                {copy.eyebrow}
              </p>
              <h1 className="max-w-full break-words text-4xl font-extrabold leading-tight tracking-tight md:text-6xl lg:max-w-4xl">
                {copy.h1}
              </h1>
              <div className="mt-6 max-w-2xl space-y-4 text-lg leading-8 text-zinc-300">
                <p>{copy.introQuestion}</p>
                <p>{copy.introAnswer}</p>
              </div>
            </div>

            <div className="grid min-w-0 max-w-[21rem] gap-4 sm:max-w-full">
              <figure className="relative min-h-[260px] overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-2xl">
                <img
                  src={visual.image}
                  alt={visual.alt[locale]}
                  loading="eager"
                  className="h-full min-h-[260px] w-full object-cover"
                  style={{ objectPosition: visual.objectPosition ?? "center" }}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#062532]/90 via-[#062532]/60 to-transparent p-4 text-white">
                  <figcaption className="text-sm font-bold">
                    {visual.caption[locale]}
                  </figcaption>
                  <a
                    href={visual.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block text-xs text-white/75 underline-offset-4 hover:text-white hover:underline"
                  >
                    {visual.credit}
                  </a>
                </div>
              </figure>

              <aside className="rounded-3xl border border-white/10 bg-white p-6 text-black shadow-sm">
                <div className="mb-5 flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#073447] text-white">
                    <WalletCards className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
                      {labels.typicalBudget}
                    </p>
                    <p className="text-2xl font-extrabold">
                      {currency.format(
                        copy.costs.reduce((sum, item) => sum + item.low, 0)
                      )}
                      {" - "}
                      {currency.format(
                        copy.costs.reduce((sum, item) => sum + item.high, 0)
                      )}
                    </p>
                  </div>
                </div>
                <p className="text-sm leading-6 text-zinc-600">
                  {labels.startingPoint}
                </p>
              </aside>
            </div>
          </div>
        </section>

        <section className="bg-zinc-50 px-5 py-14 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
                {labels.breakdown}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">
                {copy.breakdownTitle}
              </h2>
              <p className="mt-4 text-base leading-8 text-zinc-600">
                {copy.breakdownIntro}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {copy.costs.map((item) => (
                <article
                  key={item.label}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <p className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
                    {item.label}
                  </p>
                  <p className="mt-2 text-2xl font-extrabold">
                    {currency.format(item.low)} - {currency.format(item.high)}
                  </p>
                  {item.note && (
                    <p className="mt-3 text-sm leading-6 text-zinc-600">
                      {item.note}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="budget-simulator" className="bg-white px-5 py-14 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:items-start">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-zinc-100 px-3 py-2 text-sm font-bold text-zinc-700">
                <Calculator className="h-4 w-4" />
                {labels.trySimulation}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight">
                {copy.simulatorTitle}
              </h2>
              <p className="mt-4 text-base leading-8 text-zinc-600">
                {copy.simulatorIntro}
              </p>
            </div>

            <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-4 shadow-sm sm:p-6">
              <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <NumberInput
                  label={copy.monthlyLabel}
                  value={months}
                  min={1}
                  max={12}
                  onChange={setMonths}
                />
                <NumberInput
                  label={labels.travelers}
                  value={travelers}
                  min={1}
                  max={8}
                  onChange={setTravelers}
                />
                <NumberInput
                  label={labels.safetyMargin}
                  value={buffer}
                  min={0}
                  max={40}
                  onChange={setBuffer}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {copy.costs.map((item, index) => (
                  <NumberInput
                    key={item.label}
                    label={item.label}
                    value={values[index] || 0}
                    min={0}
                    onChange={(value) => updateCost(index, value)}
                  />
                ))}
              </div>

              <div className="mt-6 grid gap-3 border-t border-zinc-200 pt-5 sm:grid-cols-3">
                <Metric
                  label={labels.estimatedTotal}
                  value={currency.format(result.total)}
                />
                <Metric
                  label={labels.dailyPerson}
                  value={currency.format(result.daily)}
                />
                <Metric label={labels.status} value={result.risk} />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-zinc-50 px-5 py-14 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
                {labels.exampleBudgets}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight">
                {locale === "es"
                  ? `Presupuestos reales para ${guideContext.destination}`
                  : `Realistic budgets for ${guideContext.destination}`}
              </h2>
              <p className="mt-4 text-base leading-8 text-zinc-600">
                {labels.exampleBudgetsText}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {scenarioBudgets.map((scenario) => (
                <article
                  key={scenario.label}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                    {scenario.label}
                  </p>
                  <p className="mt-2 text-2xl font-extrabold">
                    {currency.format(scenario.value)}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">
                    {scenario.text}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-14 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-3">
            <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6">
              <h2 className="text-2xl font-extrabold">
                {labels.hiddenCosts}
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-600">
                {labels.hiddenCostsText}
              </p>
              <ul className="mt-5 space-y-3">
                {guideContext.hiddenCosts[locale].map((item) => (
                  <li key={item} className="flex gap-3 text-sm leading-6">
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6">
              <h2 className="text-2xl font-extrabold">{labels.comparison}</h2>
              <h3 className="mt-4 font-bold">
                {guideContext.comparison[locale]}
              </h3>
              <p className="mt-3 text-sm leading-7 text-zinc-600">
                {guideContext.comparisonText[locale]}
              </p>
            </article>

            <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6">
              <h2 className="text-2xl font-extrabold">
                {labels.whyBudgetsFail}
              </h2>
              <p className="mt-4 text-sm leading-7 text-zinc-600">
                {locale === "es"
                  ? "La mayoría de presupuestos fallan por mezclar costes fijos con hábitos diarios. Un vuelo o un alquiler caro se ve claro; lo que cuesta detectar son cafés, transportes, coworking, excursiones y comidas que parecen pequeñas hasta que se repiten durante semanas."
                  : "Most budgets fail because fixed costs and daily habits get mixed together. An expensive flight or rent is obvious; the harder part is cafes, transport, coworking, tours, and meals that look small until they repeat for weeks."}
              </p>
              <Link
                href="#budget-simulator"
                className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#073447] px-5 text-sm font-semibold text-white transition hover:bg-[#0b5366]"
              >
                {labels.ctaSimulator}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </div>
        </section>

        <section className="bg-zinc-50 px-5 py-14 md:px-10">
          <div className="mx-auto max-w-7xl">
            <h2 className="text-3xl font-extrabold tracking-tight">
              {labels.realScenarios}
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {guideContext.scenarios[locale].map((scenario) => (
                <article
                  key={scenario.title}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <h3 className="text-lg font-extrabold">
                    {scenario.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-zinc-600">
                    {scenario.text}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-zinc-50 px-5 py-14 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1fr_1fr]">
            <article className="rounded-3xl border border-zinc-200 bg-white p-7 shadow-sm">
              <Gauge className="mb-5 h-6 w-6" />
              <h2 className="text-2xl font-extrabold">{copy.realityTitle}</h2>
              <p className="mt-4 text-base leading-8 text-zinc-600">
                {copy.realityText}
              </p>
            </article>

            <article className="rounded-3xl bg-[#073447] p-7 text-white">
              <Plane className="mb-5 h-6 w-6" />
              <h2 className="text-2xl font-extrabold">{copy.ctaTitle}</h2>
              <p className="mt-4 text-base leading-8 text-zinc-300">
                {copy.ctaText}
              </p>
              <Link
                href={homeHref}
                className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition hover:bg-zinc-200"
              >
                {copy.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </div>
        </section>

        <section className="bg-white px-5 py-14 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">
                {labels.quickAnswers}
              </h2>
              <p className="mt-4 text-base leading-8 text-zinc-600">
                {labels.quickAnswersText}
              </p>
            </div>
            <div className="space-y-3">
              {copy.faq.map((item) => (
                <article
                  key={item.question}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5"
                >
                  <h3 className="font-bold">{item.question}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    {item.answer}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-zinc-50 px-5 py-14 md:px-10">
          <div className="mx-auto max-w-7xl">
            <h2 className="text-2xl font-extrabold">{copy.relatedTitle}</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {currentRelated.map((item) => (
                <Link
                  key={item.slug}
                  href={getSeoGuidePath(locale, item.slug)}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-black"
                >
                  <CircleCheck className="mb-4 h-5 w-5" />
                  <h3 className="font-extrabold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    {item.text}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      {includeFooter && <FooterBar localeOverride={locale} />}
    </>
  );
}

function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  const minValue = min ?? 0;
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const displayedValue = focused ? draft : String(value);

  function normalize(raw: string) {
    const parsed = raw === "" ? minValue : Number(raw);
    const withMin = Number.isFinite(parsed) ? Math.max(minValue, parsed) : minValue;
    return typeof max === "number" ? Math.min(max, withMin) : withMin;
  }

  return (
    <label>
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={displayedValue}
        onFocus={() => {
          setFocused(true);
          setDraft(Number(value) === 0 ? "" : String(value));
        }}
        onBlur={(event) => {
          setFocused(false);
          const normalized = normalize(event.target.value);
          setDraft(String(normalized));
          onChange(normalized);
        }}
        onChange={(event) => {
          const raw = event.target.value;
          setDraft(raw);
          if (raw === "") {
            onChange(minValue);
            return;
          }
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) onChange(normalize(raw));
        }}
        className="h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-black"
      />
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-xl font-extrabold">{value}</p>
    </div>
  );
}
