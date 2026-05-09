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
  ],
} satisfies Record<
  Locale,
  Array<{ slug: string; title: string; text: string }>
>;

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

  const currentRelated = relatedGuides[locale].filter(
    (item) => item.slug !== guide.slug
  );
  const homeHref = locale === "es" ? "/es" : "/en";
  const loginHref = locale === "es" ? "/es/login" : "/en/login";
  const nextLocale = locale === "es" ? "en" : "es";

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
        <header className="border-b border-black bg-black text-white">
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
                href={getSeoGuidePath(nextLocale, guide.slug)}
                className="rounded-full border border-white/15 px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {nextLocale.toUpperCase()}
              </Link>
              <Link
                href={loginHref}
                className="rounded-full bg-white px-4 py-2 text-black transition hover:bg-zinc-200"
              >
                {labels.loginButton}
              </Link>
            </nav>
          </div>
        </header>

        <section className="bg-black px-5 pb-16 pt-8 text-white md:px-10">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.9fr_0.55fr] lg:items-end">
            <div>
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
                {copy.eyebrow}
              </p>
              <h1 className="max-w-4xl text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
                {copy.h1}
              </h1>
              <div className="mt-6 max-w-2xl space-y-4 text-lg leading-8 text-zinc-300">
                <p>{copy.introQuestion}</p>
                <p>{copy.introAnswer}</p>
              </div>
            </div>

            <aside className="rounded-3xl border border-white/10 bg-white p-6 text-black shadow-sm">
              <div className="mb-5 flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-black text-white">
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
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1fr_1fr]">
            <article className="rounded-3xl border border-zinc-200 bg-white p-7 shadow-sm">
              <Gauge className="mb-5 h-6 w-6" />
              <h2 className="text-2xl font-extrabold">{copy.realityTitle}</h2>
              <p className="mt-4 text-base leading-8 text-zinc-600">
                {copy.realityText}
              </p>
            </article>

            <article className="rounded-3xl bg-black p-7 text-white">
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
  return (
    <label>
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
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
