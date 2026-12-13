"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import {
  getGuidesIndexPath,
  getSeoGuideAlternatePathForPath,
  getSeoGuidePath,
} from "@/lib/seoGuideRoutes";

type FooterTrip = {
  id: number;
  name: string;
};

type FooterGuideLink = {
  slug?: string;
  href?: string;
  label: string;
};

type FooterBarProps = {
  localeOverride?: "en" | "es";
};

export default function FooterBar({ localeOverride }: FooterBarProps = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const [trips, setTrips] = useState<FooterTrip[]>([]);
  const [openTripId, setOpenTripId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const segments = pathname?.split("/") || [];
  const pathLocale = segments[1] === "es" ? "es" : "en";
  const locale = localeOverride ?? pathLocale;
  const t = locale === "es" ? es : en;

  function withLocale(path: string) {
    if (!path.startsWith("/")) path = "/" + path;
    return `/${locale}${path}`;
  }

  function changeLanguage(newLocale: "en" | "es") {
    const seoGuidePath = getSeoGuideAlternatePathForPath(pathname, newLocale);
    if (seoGuidePath) {
      router.push(seoGuidePath);
      return;
    }

    const segments = pathname.split("/");
    if (segments[1] === "en" || segments[1] === "es") {
      segments[1] = newLocale;
      router.push(segments.join("/"));
      return;
    }

    router.push(`/${newLocale}${pathname === "/" ? "" : pathname}`);
  }

  useEffect(() => {
    async function fetchTrips() {
      setLoading(true);
      try {
        const res = await fetch("/api/trips");
        if (res.ok) setTrips(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchTrips();
  }, []);

  const tripSections = (id: number) => [
    { href: `/dashboard/trip/${id}/main`, label: t.main },
    { href: `/dashboard/trip/${id}/budget`, label: t.budget },
    { href: `/dashboard/trip/${id}/reservations`, label: t.reservations },
    { href: `/dashboard/trip/${id}/expenses`, label: t.expenses },
  ];

  const guideLinks: FooterGuideLink[] =
    locale === "es"
      ? [
          { slug: "cost-of-living-bali", label: "Coste de vida en Bali" },
          {
            slug: "budget-thailand-1-month",
            label: "Presupuesto para 1 mes en Tailandia",
          },
          {
            slug: "is-japan-expensive",
            label: "¿Japón es caro?",
          },
          {
            href: getGuidesIndexPath("es"),
            label: "Todas las guías",
          },
        ]
      : [
          { slug: "cost-of-living-bali", label: "Cost of Living in Bali" },
          {
            slug: "budget-thailand-1-month",
            label: "Thailand 1 Month Budget",
          },
          { slug: "is-japan-expensive", label: "Is Japan Expensive?" },
          {
            href: getGuidesIndexPath("en"),
            label: "All guides",
          },
        ];

  return (
    <footer className="bg-black px-6 py-10 text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-semibold">Tripilot</p>
          <p className="mt-2 text-sm text-zinc-200">{t.hero.subheadline}</p>
          <p className="mt-2 max-w-xs text-xs leading-6 text-zinc-400">
            {t.hero.subheadline3}
          </p>
          <div className="mt-4 flex flex-col items-start gap-2">
            <label className="block w-full text-sm font-medium">
              {t.language}:
            </label>
            <select
              value={locale}
              onChange={(event) =>
                changeLanguage(event.target.value as "en" | "es")
              }
              className="w-full max-w-[150px] rounded-full border border-zinc-600 bg-black px-3 py-2 text-sm text-white"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-lg font-semibold">{t.about}</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href={withLocale("/about")} className="hover:text-zinc-300">
                {t.aboutUs}
              </Link>
            </li>
            <li>
              <Link href={withLocale("/contact")} className="hover:text-zinc-300">
                {t.contact}
              </Link>
            </li>
            <li>
              <Link href={withLocale("/privacy")} className="hover:text-zinc-300">
                {t.privacyPolicy}
              </Link>
            </li>
            <li>
              <Link href={withLocale("/terms")} className="hover:text-zinc-300">
                {t.termsConditions}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-lg font-semibold">
            {locale === "es" ? "Guías" : "Guides"}
          </h3>
          <ul className="space-y-2 text-sm">
            {guideLinks.map((link) => (
              <li key={link.href ?? link.slug}>
                <Link
                  href={
                    link.href
                      ? link.href
                      : getSeoGuidePath(locale, link.slug ?? "")
                  }
                  className={
                    link.href
                      ? "font-semibold text-white underline decoration-zinc-500 underline-offset-4 hover:text-zinc-300"
                      : "text-gray-300 hover:text-white"
                  }
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-lg font-semibold">{t.yourTrips}</h3>
          {loading ? (
            <p className="text-sm text-gray-300">{t.loadingTrips}</p>
          ) : trips.length === 0 ? (
            <p className="text-sm text-gray-300">{t.noTrips}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {trips.map((trip) => (
                <li key={trip.id}>
                  <button
                    onClick={() =>
                      setOpenTripId(openTripId === trip.id ? null : trip.id)
                    }
                    className="flex w-full items-center justify-between gap-2 text-left font-medium"
                  >
                    <span className="truncate">{trip.name}</span>
                    {openTripId === trip.id ? (
                      <ChevronUp className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    )}
                  </button>

                  {openTripId === trip.id && (
                    <ul className="ml-4 mt-2 space-y-1 text-gray-300">
                      {tripSections(trip.id).map((link) => (
                        <li key={link.href}>
                          <Link
                            href={withLocale(link.href)}
                            className={
                              pathname === withLocale(link.href)
                                ? "text-white underline"
                                : "text-gray-300 hover:text-white"
                            }
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-8 border-t border-gray-800 pt-4 text-center text-sm text-zinc-500">
        <p>{t.version} 2.2.1</p>
        &copy; {new Date().getFullYear()} Tripilot Ltd
      </div>
    </footer>
  );
}
