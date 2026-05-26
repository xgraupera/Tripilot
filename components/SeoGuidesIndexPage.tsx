import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Calculator, MapPin, Search } from "lucide-react";
import { seoGuideEntries } from "@/lib/seoGuides";
import {
  getGuidesIndexPath,
  getSeoGuidePath,
  type SeoLocale,
} from "@/lib/seoGuideRoutes";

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

function getGuideCard(locale: SeoLocale, slug: string) {
  const entry = seoGuideEntries.find((item) => item.guide.slug === slug);
  if (!entry) return null;

  const content = locale === "es" && entry.guide.es ? entry.guide.es : entry.guide;

  return {
    slug,
    title: content.h1,
    description: entry.metadata[locale].description,
    href: getSeoGuidePath(locale, slug),
  };
}

export default function SeoGuidesIndexPage({ locale }: { locale: SeoLocale }) {
  const labels = copy[locale];
  const homeHref = `/${locale}`;
  const alternateLocale = locale === "es" ? "en" : "es";
  const alternateHref = getGuidesIndexPath(alternateLocale);

  return (
    <main className="min-h-screen bg-black text-black">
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

      <section className="bg-black px-6 pb-16 pt-8 text-white md:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
              {labels.eyebrow}
            </p>
          </div>
          <div className="grid gap-6 lg:grid-cols-[0.85fr_0.55fr] lg:items-end">
            <div>
              <h1 className="max-w-4xl text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
                {labels.title}
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-zinc-300">
                {labels.description}
              </p>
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
                      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-black"
                    >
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
