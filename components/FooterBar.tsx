"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

type FooterTrip = {
  id: number;
  name: string;
};

export default function FooterBar() {
  const pathname = usePathname();
  const router = useRouter();

  const [trips, setTrips] = useState<FooterTrip[]>([]);
  const [openTripId, setOpenTripId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const segments = pathname?.split("/") || [];
  const locale = segments[1] === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;

  function withLocale(path: string) {
    if (!path.startsWith("/")) path = "/" + path;
    return `/${locale}${path}`;
  }

  const currentLocale = locale;

  function changeLanguage(newLocale: "en" | "es") {
    const segments = pathname.split("/");
    segments[1] = newLocale;
    router.push(segments.join("/"));
  }

  useEffect(() => {
    fetchTrips();
  }, []);

  async function fetchTrips() {
    setLoading(true);
    try {
      const res = await fetch("/api/trips");
      if (res.ok) {
        setTrips(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const tripSections = (id: number) => [
    { href: `/dashboard/trip/${id}/main`, label: t.main },
    { href: `/dashboard/trip/${id}/budget`, label: t.budget },
    
    { href: `/dashboard/trip/${id}/reservations`, label: t.reservations },
  
    { href: `/dashboard/trip/${id}/expenses`, label: t.expenses },
  ];
{/*
  { href: `/dashboard/trip/${id}/itinerary`, label: t.itinerary },
  { href: `/dashboard/trip/${id}/checklist`, label: t.checklist },
*/}
  return (
    <footer className="bg-black px-6 py-10 text-white">
      <div className="max-w-7xl mx-auto grid grid-cols-1 gap-10 md:grid-cols-3">
        {/* Branding */}
        <div>
          <p className="text-lg font-semibold">Tripilot</p>
          <p className="mt-2 text-sm text-zinc-200">{t.hero.subheadline}</p>
          <p className="mt-2 max-w-xs text-xs leading-6 text-zinc-400">
            {t.hero.subheadline3}
          </p>
           <div className="mt-4 flex flex-col items-start gap-2">
  <label className="text-sm font-medium block w-full">{t.language}:</label>
  <select
    value={currentLocale}
    onChange={(e) => changeLanguage(e.target.value as "en" | "es")}
    className="w-full max-w-[150px] rounded-full border border-zinc-600 bg-black px-3 py-2 text-sm text-white"
  >
    <option value="en">English</option>
    <option value="es">Español</option>
  </select>
</div>
        </div>
        

        {/* Quick links */}
        <div>
          <h3 className="font-semibold text-lg mb-3">{t.about}</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href={withLocale("/about")}>{t.aboutUs}</Link></li>
            <li><Link href={withLocale("/contact")}>{t.contact}</Link></li>
            <li><Link href={withLocale("/privacy")}>{t.privacyPolicy}</Link></li>
            <li><Link href={withLocale("/terms")}>{t.termsConditions}</Link></li>
          </ul>
        </div>

        {/* Trips */}
        <div>
          <h3 className="font-semibold text-lg mb-3">{t.yourTrips}</h3>
          {loading ? (
            <p className="text-gray-300 text-sm">{t.loadingTrips}</p>
          ) : trips.length === 0 ? (
            <p className="text-gray-300 text-sm">{t.noTrips}</p>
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
                    {trip.name}
                    {openTripId === trip.id ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {openTripId === trip.id && (
                    <ul className="ml-4 mt-2 space-y-1 text-gray-300">
                      {tripSections(trip.id).map((link) => (
                        <li key={link.href}>
                          <Link
                            href={withLocale(link.href)}
                            className={pathname === withLocale(link.href) ? "text-white underline" : "text-gray-300 hover:text-white"}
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

      {/* Bottom bar */}
      <div className="mt-8 border-t border-gray-800 pt-4 text-center text-sm text-zinc-500">
        <p>Version 2.0</p>
        &copy; {new Date().getFullYear()} Tripilot Ltd
      </div>

      
    </footer>
  );
}
