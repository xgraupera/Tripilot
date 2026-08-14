import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Calculator, MapPin, Search } from "lucide-react";
import { seoGuideEntries } from "@/lib/seoGuides";
import {
  getGuidesIndexPath,
  getSeoGuidePath,
  type SeoLocale,
} from "@/lib/seoGuideRoutes";
import { getSeoGuideVisual } from "@/lib/seoGuideVisuals";

const guideGroups = [
  {
    key: "costOfLiving",
    icon: MapPin,
    slugs: [
      "cost-of-living-bali",
      "cost-of-living-lisbon",
      "cost-of-living-vietnam",
      "cost-of-living-mexico-city",
      "cost-of-living-seoul",
      "cost-of-living-taiwan",
    ],
  },
  {
    key: "monthlyBudgets",
    icon: Calculator,
    slugs: [
      "budget-thailand-1-month",
      "budget-japan-1-month",
      "budget-colombia-1-month",
      "is-1000-euro-enough-thailand",
    ],
  },
  {
    key: "realityChecks",
    icon: Search,
    slugs: [
      "is-japan-expensive",
      "is-seoul-expensive",
      "is-taiwan-expensive",
      "is-bali-expensive",
    ],
  },
] as const;

const copy = {
  en: {
    eyebrow: "Tripilot guides",
    title: "Destination budget guides",
    description:
      "Compare real trip budgets, cost of living guides, and quick reality checks before you book.",
    simulatorCta: "Try the simulator",
    about: "About us",
    contact: "Contact",
    login: "Log in",
    groups: {
      costOfLiving: "Cost of living",
      monthlyBudgets: "One-month budgets",
      realityChecks: "Is it expensive?",
    },
  },
  es: {
    eyebrow: "Guías de Tripilot",
    title: "Guías de presupuesto por destino",
    description:
      "Compara presupuestos reales, costes de vida y comprobaciones rápidas antes de reservar.",
    simulatorCta: "Probar el simulador",
    about: "Sobre nosotros",
    contact: "Contacto",
    login: "Entrar",
    groups: {
      costOfLiving: "Coste de vida",
      monthlyBudgets: "Presupuestos de un mes",
      realityChecks: "¿Es caro?",
    },
  },
} satisfies Record<
  SeoLocale,
  {
    eyebrow: string;
    title: string;
    description: string;
    simulatorCta: string;
    about: string;
    contact: string;
    login: string;
    groups: Record<(typeof guideGroups)[number]["key"], string>;
  }
>;

const staticGuideCards: Partial<
  Record<string, Record<SeoLocale, { title: string; description: string }>>
> = {
  "cost-of-living-bali": {
    en: {
      title: "Cost of Living in Bali (2026): How much do you really need?",
      description:
        "Discover how much you need to live in Bali. Use our budget simulator to plan your trip and avoid running out of money.",
    },
    es: {
      title: "Coste de vida en Bali (2026): ¿cuánto necesitas realmente?",
      description:
        "Descubre cuánto necesitas para vivir en Bali. Usa el simulador de presupuesto de Tripilot para planificar sin quedarte sin dinero.",
    },
  },
  "budget-japan-1-month": {
    en: {
      title: "Budget for Japan for 1 Month (2026): What should you expect?",
      description:
        "Plan a realistic one month Japan budget. Estimate accommodation, food, transport, activities, and daily spending with Tripilot.",
    },
    es: {
      title:
        "Presupuesto para Japón durante 1 mes (2026): ¿qué deberías esperar?",
      description:
        "Planifica un presupuesto realista para un mes en Japón. Estima alojamiento, comida, transporte, actividades y gasto diario con Tripilot.",
    },
  },
  "is-1000-euro-enough-thailand": {
    en: {
      title: "Is 1000 Euro Enough for Thailand in 2026?",
      description:
        "Find out whether 1000 EUR is enough for Thailand. Use a simple travel budget simulator for food, stays, transport, and activities.",
    },
    es: {
      title: "¿Bastan 1000 euros para Tailandia en 2026?",
      description:
        "Comprueba si 1000 EUR bastan para Tailandia. Usa un simulador sencillo para alojamiento, comida, transporte y actividades.",
    },
  },
};

function getGuideCard(locale: SeoLocale, slug: string) {
  const entry = seoGuideEntries.find((item) => item.guide.slug === slug);
  const staticCard = staticGuideCards[slug]?.[locale];
  if (!entry && !staticCard) return null;

  const content =
    entry && locale === "es" && entry.guide.es ? entry.guide.es : entry?.guide;

  return {
    slug,
    title: content?.h1 ?? staticCard!.title,
    description: entry?.metadata[locale].description ?? staticCard!.description,
    href: getSeoGuidePath(locale, slug),
    visual: getSeoGuideVisual(slug),
  };
}

export default function SeoGuidesIndexPage({ locale }: { locale: SeoLocale }) {
  const labels = copy[locale];
  const homeHref = `/${locale}`;
  const alternateLocale = locale === "es" ? "en" : "es";
  const alternateHref = getGuidesIndexPath(alternateLocale);

  return (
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
              href={`${homeHref}/login`}
              className="rounded-full bg-white px-4 py-2 text-black transition hover:bg-zinc-200"
            >
              {labels.login}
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
              href={`${homeHref}/login`}
              className="inline-flex h-10 items-center justify-center rounded-full bg-white px-4 font-bold text-black transition hover:bg-zinc-200"
            >
              {labels.login}
            </Link>
          </nav>
        </div>
      </header>

      <section className="overflow-hidden bg-black px-6 pb-16 pt-8 text-white md:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
              {labels.eyebrow}
            </p>
          </div>
          <div className="grid min-w-0 gap-6 lg:grid-cols-[0.85fr_0.55fr] lg:items-start">
            <div className="min-w-0 max-w-[20.5rem] sm:max-w-full">
              <h1 className="max-w-full break-words text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
                {labels.title}
              </h1>
              <p className="mt-5 max-w-full text-lg leading-8 text-zinc-300 lg:max-w-2xl">
                {labels.description}
              </p>
            </div>
            <div className="grid min-w-0 max-w-[20.5rem] gap-3 sm:max-w-full lg:justify-self-end">
              <div className="grid min-w-0 grid-cols-3 gap-2">
                {[
                  "cost-of-living-bali",
                  "budget-japan-1-month",
                  "cost-of-living-lisbon",
                ].map((slug) => {
                  const visual = getSeoGuideVisual(slug);

                  return (
                    <img
                      key={slug}
                      src={visual.image}
                      alt={visual.alt[locale]}
                      loading="eager"
                      className="h-24 w-full min-w-0 rounded-2xl border border-white/10 object-cover shadow-lg sm:h-32 lg:h-28"
                      style={{
                        objectPosition: visual.objectPosition ?? "center",
                      }}
                    />
                  );
                })}
              </div>
              <Link
                href={`/${locale}#trip-simulator`}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition hover:bg-zinc-200 sm:w-auto lg:justify-self-end"
              >
                {labels.simulatorCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-zinc-50 px-6 py-14 md:px-10">
        <div className="mx-auto grid max-w-7xl gap-10">
          {guideGroups.map((group) => {
            const Icon = group.icon;
            const cards = group.slugs
              .map((slug) => getGuideCard(locale, slug))
              .filter(Boolean);

            return (
              <section key={group.key} className="grid gap-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-black text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="text-2xl font-extrabold tracking-tight">
                    {labels.groups[group.key]}
                  </h2>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {cards.map((guide) => (
                    <Link
                      key={guide!.slug}
                      href={guide!.href}
                      className="group rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-black"
                    >
                      <span className="relative mb-4 block aspect-[16/9] overflow-hidden rounded-xl bg-zinc-100">
                        <img
                          src={guide!.visual.image}
                          alt={guide!.visual.alt[locale]}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                          style={{
                            objectPosition:
                              guide!.visual.objectPosition ?? "center",
                          }}
                        />
                        <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-[#062532]/80 to-transparent px-3 py-2 text-[11px] font-semibold text-white/85">
                          {guide!.visual.caption[locale]} - {guide!.visual.credit}
                        </span>
                      </span>
                      <h3 className="text-lg font-extrabold leading-7">
                        {guide!.title}
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-zinc-600">
                        {guide!.description}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-black">
                        {locale === "es" ? "Leer guía" : "Read guide"}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </section>
    </main>
  );
}
