"use client";

import { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Calculator,
  ChevronDown,
  CircleCheck,
  Gauge,
  Route,
  WalletCards,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

type CityKey =
  | "madrid"
  | "barcelona"
  | "london"
  | "paris"
  | "newYork"
  | "tokyo"
  | "bangkok"
  | "mexicoCity";

type SimulatorState = {
  origin: CityKey;
  destination: CityKey;
  travelers: number;
  days: number;
  budget: number;
  flights: number;
  accommodationPerNight: number;
  transport: number;
  activities: number;
  insurance: number;
  mealsPerDay: number;
  localTransportPerDay: number;
  extrasPerDay: number;
  bufferPercent: number;
};

type NumericSimulatorField = Exclude<
  keyof SimulatorState,
  "origin" | "destination"
>;

type SimulationResult = {
  fixedCosts: number;
  accommodation: number;
  dailyPerTraveler: number;
  dailyTotal: number;
  buffer: number;
  projectedTotal: number;
  remaining: number;
  allowedDaily: number;
  nights: number;
  rooms: number;
  riskRatio: number;
  riskLabel: "controlled" | "tight" | "risk";
  dailyAdjustment: number;
};

type LandingCopy = typeof es.landing;

type DistributionItem = {
  label: string;
  value: number;
  color: string;
};

type PendingSimulation = {
  trip: {
    name: string;
    origin: string;
    startDate: string;
    endDate: string;
    travelers: number;
    targetBudget: number;
    latitude: number;
    longitude: number;
  };
  categories: Array<{ key: string; value: number }>;
};

const PENDING_SIMULATION_KEY = "tripilot.pendingSimulation";

const eur = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const cityKeys: CityKey[] = [
  "madrid",
  "barcelona",
  "london",
  "paris",
  "newYork",
  "tokyo",
  "bangkok",
  "mexicoCity",
];

const cityProfiles: Record<
  CityKey,
  {
    flightZone: "spain" | "europe" | "america" | "asia";
    travelArea: "spain" | "schengen" | "uk" | "america" | "asia";
    accommodationPerNight: number;
    mealsPerDay: number;
    localTransportPerDay: number;
    extrasPerDay: number;
    activities: number;
    internalTransport: number;
    latitude: number;
    longitude: number;
  }
> = {
  madrid: {
    flightZone: "spain",
    travelArea: "spain",
    accommodationPerNight: 95,
    mealsPerDay: 38,
    localTransportPerDay: 8,
    extrasPerDay: 14,
    activities: 120,
    internalTransport: 80,
    latitude: 40.4168,
    longitude: -3.7038,
  },
  barcelona: {
    flightZone: "spain",
    travelArea: "spain",
    accommodationPerNight: 120,
    mealsPerDay: 42,
    localTransportPerDay: 9,
    extrasPerDay: 16,
    activities: 150,
    internalTransport: 90,
    latitude: 41.3874,
    longitude: 2.1686,
  },
  london: {
    flightZone: "europe",
    travelArea: "uk",
    accommodationPerNight: 170,
    mealsPerDay: 58,
    localTransportPerDay: 16,
    extrasPerDay: 22,
    activities: 210,
    internalTransport: 120,
    latitude: 51.5072,
    longitude: -0.1276,
  },
  paris: {
    flightZone: "europe",
    travelArea: "schengen",
    accommodationPerNight: 155,
    mealsPerDay: 54,
    localTransportPerDay: 13,
    extrasPerDay: 20,
    activities: 190,
    internalTransport: 110,
    latitude: 48.8566,
    longitude: 2.3522,
  },
  newYork: {
    flightZone: "america",
    travelArea: "america",
    accommodationPerNight: 220,
    mealsPerDay: 70,
    localTransportPerDay: 18,
    extrasPerDay: 30,
    activities: 280,
    internalTransport: 160,
    latitude: 40.7128,
    longitude: -74.006,
  },
  tokyo: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 135,
    mealsPerDay: 46,
    localTransportPerDay: 14,
    extrasPerDay: 18,
    activities: 240,
    internalTransport: 280,
    latitude: 35.6762,
    longitude: 139.6503,
  },
  bangkok: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 70,
    mealsPerDay: 24,
    localTransportPerDay: 8,
    extrasPerDay: 14,
    activities: 170,
    internalTransport: 180,
    latitude: 13.7563,
    longitude: 100.5018,
  },
  mexicoCity: {
    flightZone: "america",
    travelArea: "america",
    accommodationPerNight: 82,
    mealsPerDay: 28,
    localTransportPerDay: 7,
    extrasPerDay: 14,
    activities: 150,
    internalTransport: 130,
    latitude: 19.4326,
    longitude: -99.1332,
  },
};

const flightBaseByZone = {
  spain: { spain: 90, europe: 160, america: 650, asia: 830 },
  europe: { spain: 160, europe: 170, america: 620, asia: 780 },
  america: { spain: 650, europe: 620, america: 240, asia: 980 },
  asia: { spain: 830, europe: 780, america: 980, asia: 180 },
};

function getFlightEstimate(origin: CityKey, destination: CityKey) {
  if (origin === destination) return 0;

  const originZone = cityProfiles[origin].flightZone;
  const destinationZone = cityProfiles[destination].flightZone;
  const base = flightBaseByZone[originZone][destinationZone];
  const routeAdjustment = ((origin.length * 17 + destination.length * 23) % 90) - 25;

  return Math.max(60, base + routeAdjustment);
}

function getNightCount(days: number) {
  return Math.max(days - 1, 1);
}

function getRoomCount(travelers: number) {
  return Math.max(1, Math.ceil(travelers / 2));
}

function scaleGroupCost(base: number, travelers: number) {
  return Math.round(base * Math.max(0.65, travelers / 2));
}

function getRouteRequirements(origin: CityKey, destination: CityKey, days: number) {
  const originProfile = cityProfiles[origin];
  const destinationProfile = cityProfiles[destination];
  const europeanOrigin =
    originProfile.travelArea === "spain" ||
    originProfile.travelArea === "schengen" ||
    originProfile.travelArea === "uk";
  const europeanDestination =
    destinationProfile.travelArea === "spain" ||
    destinationProfile.travelArea === "schengen" ||
    destinationProfile.travelArea === "uk";
  const domesticOrSchengen =
    (originProfile.travelArea === "spain" ||
      originProfile.travelArea === "schengen") &&
    (destinationProfile.travelArea === "spain" ||
      destinationProfile.travelArea === "schengen");
  const regionalEurope = europeanOrigin && europeanDestination;

  if (origin === destination || domesticOrSchengen) {
    return {
      insuranceAndDocuments: 0,
      sim: 0,
      documentationShare: 0,
    };
  }

  if (regionalEurope) {
    return {
      insuranceAndDocuments: 0,
      sim: 0,
      documentationShare: 0,
    };
  }

  const longTripExtra = days >= 10 ? 15 : days >= 5 ? 8 : 0;
  const base = destinationProfile.travelArea === "asia" ? 60 : 50;

  return {
    insuranceAndDocuments: base + longTripExtra,
    sim: 18 + (days >= 10 ? 12 : 0),
    documentationShare: destinationProfile.travelArea === "asia" ? 0.3 : 0.2,
  };
}

function getIntercityTransport(
  origin: CityKey,
  destination: CityKey,
  travelers: number,
  days: number
) {
  if (origin === destination || days < 5) return 0;

  const destinationProfile = cityProfiles[destination];
  const sameZone =
    cityProfiles[origin].flightZone === destinationProfile.flightZone;
  const durationFactor = days >= 14 ? 1 : days >= 10 ? 0.75 : 0.45;
  const routeFactor = sameZone ? 0.7 : 1;
  const travelerFactor = 0.5 + travelers * 0.25;

  return Math.round(
    destinationProfile.internalTransport *
      durationFactor *
      routeFactor *
      travelerFactor
  );
}

function buildSimulationDefaults(
  origin: CityKey,
  destination: CityKey,
  travelers: number,
  days: number
): SimulatorState {
  const profile = cityProfiles[destination];
  const nights = getNightCount(days);
  const rooms = getRoomCount(travelers);
  const flights = getFlightEstimate(origin, destination) * travelers;
  const accommodation = profile.accommodationPerNight * nights * rooms;
  const transport = getIntercityTransport(
    origin,
    destination,
    travelers,
    days
  );
  const activities = scaleGroupCost(profile.activities, travelers);
  const routeRequirements = getRouteRequirements(origin, destination, days);
  const insuranceAndDocuments =
    routeRequirements.insuranceAndDocuments * travelers;
  const daily =
    (profile.mealsPerDay +
      profile.localTransportPerDay +
      profile.extrasPerDay) *
    travelers *
    days;
  const fixed =
    flights +
    accommodation +
    transport +
    activities +
    insuranceAndDocuments;
  const suggestedBudget = Math.ceil(((fixed + daily) * 1.12) / 100) * 100;

  return {
    origin,
    destination,
    travelers,
    days,
    budget: suggestedBudget,
    flights,
    accommodationPerNight: profile.accommodationPerNight,
    transport,
    activities,
    insurance: insuranceAndDocuments,
    mealsPerDay: profile.mealsPerDay,
    localTransportPerDay: profile.localTransportPerDay,
    extrasPerDay: profile.extrasPerDay,
    bufferPercent: 5,
  };
}

const initialSimulation = buildSimulationDefaults("madrid", "tokyo", 2, 14);

function buildPendingSimulation(
  simulation: SimulatorState,
  result: SimulationResult,
  destinationName: string,
  originName: string
): PendingSimulation {
  const startDate = new Date();
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + Math.max(simulation.days - 1, 0));

  const meals = simulation.mealsPerDay * simulation.travelers * simulation.days;
  const localTransport =
    simulation.localTransportPerDay * simulation.travelers * simulation.days;
  const extras = simulation.extrasPerDay * simulation.travelers * simulation.days;
  const routeRequirements = getRouteRequirements(
    simulation.origin,
    simulation.destination,
    simulation.days
  );
  const documentation = Math.round(
    simulation.insurance * routeRequirements.documentationShare
  );
  const health = Math.max(0, Math.round(simulation.insurance - documentation));
  const technology = Math.round(
    routeRequirements.sim * simulation.travelers
  );
  const others = Math.max(0, Math.round(extras * 0.75 + result.buffer));
  const destinationProfile = cityProfiles[simulation.destination];

  return {
    trip: {
      name: destinationName,
      origin: originName,
      startDate: datePayload(startDate),
      endDate: datePayload(endDate),
      travelers: simulation.travelers,
      targetBudget: simulation.budget,
      latitude: destinationProfile.latitude,
      longitude: destinationProfile.longitude,
    },
    categories: [
      { key: "Flights", value: Math.round(simulation.flights) },
      { key: "Accommodation", value: Math.round(result.accommodation) },
      {
        key: "Internal Transport",
        value: Math.round(simulation.transport + localTransport),
      },
      { key: "Health", value: health },
      { key: "Documentation", value: documentation },
      { key: "Activities", value: Math.round(simulation.activities) },
      { key: "Meals", value: Math.round(meals) },
      { key: "Technology/SIM", value: technology },
      { key: "Others", value: others },
    ],
  };
}

function datePayload(date: Date) {
  return date.toISOString().split("T")[0];
}

async function persistSimulation(payload: PendingSimulation) {
  const tripRes = await fetch("/api/trips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload.trip),
  });

  if (tripRes.status === 401) return { status: "auth" as const };
  if (!tripRes.ok) return { status: "error" as const };

  const trip = await tripRes.json();
  const budgetRes = await fetch("/api/budget/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tripId: trip.id, categories: payload.categories }),
  });

  if (!budgetRes.ok) return { status: "error" as const };

  return { status: "ok" as const, tripId: trip.id as number };
}

export default function HomePage() {
  const router = useRouter();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [simulation, setSimulation] =
    useState<SimulatorState>(initialSimulation);
  const [savingSimulation, setSavingSimulation] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const segments = pathname?.split("/") || [];
  const locale = segments[1] === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.landing;

  function withLocale(path: string) {
    if (!path.startsWith("/")) path = "/" + path;
    return `/${locale}${path}`;
  }

  function loginRedirect() {
    const callbackUrl = encodeURIComponent(`/${locale}/?saveSimulation=1`);
    router.push(`/${locale}/login?callbackUrl=${callbackUrl}`);
  }

  function updateField<K extends keyof SimulatorState>(
    key: K,
    value: SimulatorState[K]
  ) {
    setSimulation((current) => ({ ...current, [key]: value }));
  }

  function applyRouteDefaults(next: Partial<SimulatorState>) {
    setSimulation((current) => {
      const origin = next.origin ?? current.origin;
      const destination = next.destination ?? current.destination;
      const travelers = next.travelers ?? current.travelers;
      const days = next.days ?? current.days;

      return buildSimulationDefaults(origin, destination, travelers, days);
    });
  }

  const result = useMemo<SimulationResult>(() => {
    const nights = getNightCount(simulation.days);
    const rooms = getRoomCount(simulation.travelers);
    const accommodation = simulation.accommodationPerNight * nights * rooms;
    const fixedCosts =
      simulation.flights +
      accommodation +
      simulation.transport +
      simulation.activities +
      simulation.insurance;
    const dailyPerTraveler =
      simulation.mealsPerDay +
      simulation.localTransportPerDay +
      simulation.extrasPerDay;
    const dailyTotal =
      dailyPerTraveler * simulation.travelers * simulation.days;
    const subtotal = fixedCosts + dailyTotal;
    const buffer = subtotal * (simulation.bufferPercent / 100);
    const projectedTotal = subtotal + buffer;
    const remaining = simulation.budget - projectedTotal;
    const allowedDaily =
      (simulation.budget - fixedCosts) /
      Math.max(simulation.days * simulation.travelers, 1);
    const riskRatio = projectedTotal / Math.max(simulation.budget, 1);
    const riskLabel =
      riskRatio <= 0.9 ? "controlled" : riskRatio <= 1 ? "tight" : "risk";
    const dailyAdjustment = Math.max(0, dailyPerTraveler - allowedDaily);

    return {
      fixedCosts,
      accommodation,
      dailyPerTraveler,
      dailyTotal,
      buffer,
      projectedTotal,
      remaining,
      allowedDaily,
      nights,
      rooms,
      riskRatio,
      riskLabel,
      dailyAdjustment,
    };
  }, [simulation]);

  const simulatorFields: NumericSimulatorField[] = [
    "flights",
    "accommodationPerNight",
    "transport",
    "activities",
    "insurance",
    "mealsPerDay",
    "localTransportPerDay",
    "extrasPerDay",
    "bufferPercent",
  ];

  async function saveSimulationTrip(payload?: PendingSimulation) {
    const nextPayload =
      payload ??
      buildPendingSimulation(
        simulation,
        result,
        copy.simulator.cities[simulation.destination],
        copy.simulator.cities[simulation.origin]
      );

    setSavingSimulation(true);
    setSaveMessage("");
    window.localStorage.setItem(
      PENDING_SIMULATION_KEY,
      JSON.stringify(nextPayload)
    );

    try {
      const saved = await persistSimulation(nextPayload);

      if (saved.status === "auth") {
        setSaveMessage(copy.simulator.loginToSave);
        loginRedirect();
        return;
      }

      if (saved.status === "error") {
        setSaveMessage(copy.simulator.saveError);
        return;
      }

      window.localStorage.removeItem(PENDING_SIMULATION_KEY);
      setSaveMessage(copy.simulator.saved);
      router.push(`/${locale}/dashboard/trip/${saved.tripId}/main`);
    } catch {
      setSaveMessage(copy.simulator.saveError);
    } finally {
      setSavingSimulation(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldSave = params.get("saveSimulation") === "1";
    const pending = window.localStorage.getItem(PENDING_SIMULATION_KEY);

    if (!shouldSave || !pending) return;

    try {
      saveSimulationTrip(JSON.parse(pending) as PendingSimulation);
    } catch {
      window.localStorage.removeItem(PENDING_SIMULATION_KEY);
    }
  }, []);

  return (
    <>
      <Head>
        <title>{t.title}</title>
        <meta name="description" content={t.description} />
      </Head>

      <main className="tripilot-landing -mt-[env(safe-area-inset-top)] min-h-screen bg-black pt-[env(safe-area-inset-top)] text-black">
        <section className="border-b border-black bg-black text-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 md:px-10 lg:px-12">
            <div className="flex items-center gap-3 py-3">
              <Image
                src="/icon.png"
                alt=""
                width={34}
                height={34}
                priority
              />
              <span className="text-xl font-extrabold tracking-wide md:text-2xl">
                Tripilot
              </span>
            </div>

            <nav className="hidden items-center gap-2 text-sm font-semibold text-zinc-300 md:flex">
              <Link
                href={withLocale("/about")}
                className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {t.aboutUs}
              </Link>
              <Link
                href={withLocale("/contact")}
                className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {t.contact}
              </Link>
              <Link
                href={`/${locale === "es" ? "en" : "es"}`}
                className="rounded-full border border-white/15 px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {locale === "es" ? "EN" : "ES"}
              </Link>
              <Link
                href={withLocale("/login")}
                className="rounded-full bg-white px-4 py-2 text-black transition hover:bg-zinc-200"
              >
                {t.auth.loginButton}
              </Link>
            </nav>
          </div>

          <div className="mx-auto grid min-h-[78vh] max-w-7xl items-center gap-12 px-6 pb-14 pt-2 md:grid-cols-[0.9fr_1.1fr] md:px-10 lg:px-12">
            <div className="space-y-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-zinc-200">
                <Bot className="h-4 w-4" />
                {copy.hero.eyebrow}
              </div>

              <div className="space-y-5">
                <h1 className="max-w-3xl text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl">
                  {copy.hero.title}
                </h1>
                <p className="max-w-xl text-lg leading-8 text-zinc-300">
                  {copy.hero.description}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => setExpanded(true)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition hover:bg-zinc-200"
                >
                  <Calculator className="h-4 w-4" />
                  {copy.hero.simulateCta}
                </button>
                <button
                  onClick={() => router.push(withLocale("/login"))}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white px-6 text-sm font-semibold text-white transition hover:bg-white hover:text-black"
                >
                  {copy.hero.createCta}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <TripSimulator
              copy={copy}
              expanded={expanded}
              setExpanded={setExpanded}
              simulation={simulation}
              updateField={updateField}
              applyRouteDefaults={applyRouteDefaults}
              result={result}
              simulatorFields={simulatorFields}
              savingSimulation={savingSimulation}
              saveMessage={saveMessage}
              onSaveSimulation={() => saveSimulationTrip()}
            />
          </div>
        </section>

        <section className="border-b border-zinc-200 bg-white px-6 py-16 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-5 md:grid-cols-3">
            {[
              {
                icon: WalletCards,
                title: copy.cards.realisticBudget.title,
                text: copy.cards.realisticBudget.text,
              },
              {
                icon: Gauge,
                title: copy.cards.visibleRisk.title,
                text: copy.cards.visibleRisk.text,
              },
              {
                icon: Bot,
                title: copy.cards.ai.title,
                text: copy.cards.ai.text,
              },
            ].map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-zinc-200 bg-white p-7"
              >
                <item.icon className="mb-7 h-6 w-6 text-black" />
                <h2 className="mb-3 text-xl font-bold">{item.title}</h2>
                <p className="leading-7 text-zinc-600">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-black px-6 py-16 text-white md:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
                {copy.pricing.eyebrow}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">
                {copy.pricing.title}
              </h2>
              <p className="mt-5 max-w-xl text-base leading-8 text-zinc-300">
                {copy.pricing.description}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <PricingCard
                title={copy.pricing.free.title}
                price={copy.pricing.free.price}
                items={copy.pricing.free.items}
              />
              <PricingCard
                title={copy.pricing.trip.title}
                price={copy.pricing.trip.price}
                items={copy.pricing.trip.items}
              />
              <PricingCard
                featured
                title={copy.pricing.premium.title}
                price={copy.pricing.premium.price}
                items={copy.pricing.premium.items}
                cta={copy.pricing.cta}
                href={withLocale("/login")}
              />
            </div>
          </div>
        </section>

        <section className="bg-zinc-50 px-6 py-16 md:px-10">
          <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
                {copy.ux.eyebrow}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">
                {copy.ux.title}
              </h2>
            </div>
            <div className="grid gap-4 text-zinc-700 sm:grid-cols-2">
              {copy.ux.points.map((text) => (
                <div key={text} className="flex gap-3">
                  <CircleCheck className="mt-1 h-5 w-5 shrink-0 text-black" />
                  <p className="leading-7">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function TripSimulator({
  copy,
  expanded,
  setExpanded,
  simulation,
  updateField,
  applyRouteDefaults,
  result,
  simulatorFields,
  savingSimulation,
  saveMessage,
  onSaveSimulation,
}: {
  copy: LandingCopy;
  expanded: boolean;
  setExpanded: (value: boolean) => void;
  simulation: SimulatorState;
  updateField: <K extends keyof SimulatorState>(
    key: K,
    value: SimulatorState[K]
  ) => void;
  applyRouteDefaults: (next: Partial<SimulatorState>) => void;
  result: SimulationResult;
  simulatorFields: NumericSimulatorField[];
  savingSimulation: boolean;
  saveMessage: string;
  onSaveSimulation: () => void;
}) {
  function updateNumberField(field: NumericSimulatorField, value: number) {
    updateField(field, value as SimulatorState[typeof field]);
  }

  const riskTone =
    result.riskLabel === "controlled"
      ? "border border-emerald-200 bg-emerald-100 text-emerald-800"
      : result.riskLabel === "tight"
        ? "border border-amber-200 bg-amber-100 text-amber-900"
        : "border border-red-200 bg-red-100 text-red-800";

  const distribution: DistributionItem[] = [
    {
      label: copy.simulator.distribution.flights,
      value: simulation.flights,
      color: "#09090b",
    },
    {
      label: copy.simulator.distribution.accommodation,
      value: result.accommodation,
      color: "#3f3f46",
    },
    {
      label: copy.simulator.distribution.daily,
      value: result.dailyTotal,
      color: "#71717a",
    },
    {
      label: copy.simulator.distribution.transport,
      value: simulation.transport,
      color: "#a1a1aa",
    },
    {
      label: copy.simulator.distribution.activities,
      value: simulation.activities,
      color: "#d4d4d8",
    },
    {
      label: copy.simulator.distribution.insurance,
      value: simulation.insurance,
      color: "#e4e4e7",
    },
    {
      label: copy.simulator.distribution.buffer,
      value: result.buffer,
      color: "#f4f4f5",
    },
  ].filter((item) => item.value > 0);

  return (
    <aside className="rounded-3xl border border-zinc-700 bg-white p-4 text-black shadow-2xl md:p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
            {copy.simulator.eyebrow}
          </p>
          <h2 className="text-2xl font-extrabold">
            {copy.simulator.title}
          </h2>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${riskTone}`}>
          {copy.simulator.risk[result.riskLabel]}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label={copy.simulator.fields.origin}
          value={simulation.origin}
          copy={copy}
          onChange={(value) => applyRouteDefaults({ origin: value })}
        />
        <SelectField
          label={copy.simulator.fields.destination}
          value={simulation.destination}
          copy={copy}
          onChange={(value) => applyRouteDefaults({ destination: value })}
        />
        <NumberField
          field="travelers"
          label={copy.simulator.fields.travelers}
          value={simulation.travelers}
          onChange={(_, value) => applyRouteDefaults({ travelers: value })}
        />
        <NumberField
          field="days"
          label={copy.simulator.fields.days}
          value={simulation.days}
          onChange={(_, value) => applyRouteDefaults({ days: value })}
        />
        <NumberField
          field="budget"
          label={copy.simulator.fields.budget}
          value={simulation.budget}
          onChange={updateNumberField}
          className="sm:col-span-2"
          suffix="EUR"
        />
      </div>

      <div className="my-5 grid gap-3 border-y border-zinc-200 py-5 sm:grid-cols-3">
        <Metric
          label={copy.simulator.metrics.projected}
          value={eur.format(result.projectedTotal)}
        />
        <Metric
          label={
            result.remaining >= 0
              ? copy.simulator.metrics.margin
              : copy.simulator.metrics.over
          }
          value={eur.format(Math.abs(result.remaining))}
        />
        <Metric
          label={copy.simulator.metrics.flight}
          value={eur.format(simulation.flights)}
        />
      </div>

      <button
        onClick={() => setExpanded(!expanded)}
        className="mb-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-black px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
      >
        {expanded ? copy.simulator.hideDetails : copy.simulator.openDetails}
        <ChevronDown
          className={`h-4 w-4 transition ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded && (
        <div className="space-y-5">
          <BudgetDistribution
            title={copy.simulator.distributionTitle}
            items={distribution}
            total={result.projectedTotal}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            {simulatorFields.map((field) => (
              <NumberField
                key={field}
                field={field}
                label={copy.simulator.fields[field]}
                value={simulation[field] as number}
                onChange={updateNumberField}
                suffix={field === "bufferPercent" ? "%" : "EUR"}
              />
            ))}
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="mb-3 flex items-center gap-2 font-bold">
              <Route className="h-4 w-4" />
              {copy.simulator.formulaTitle}
            </div>
            <p className="text-sm leading-6 text-zinc-600">
              {copy.simulator.formulaText}
            </p>
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              {copy.simulator.roomsNote
                .replace("{{rooms}}", String(result.rooms))
                .replace("{{nights}}", String(result.nights))}
            </p>
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              {copy.simulator.routeNote}
            </p>
            {result.dailyAdjustment > 0 && (
              <p className="mt-3 text-sm font-semibold text-black">
                {copy.simulator.adjustmentPrefix}{" "}
                {eur.format(result.dailyAdjustment)}{" "}
                {copy.simulator.adjustmentSuffix}
              </p>
            )}
          </div>

          <button
            onClick={onSaveSimulation}
            disabled={savingSimulation}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            <WalletCards className="h-4 w-4" />
            {savingSimulation
              ? copy.simulator.savingTrip
              : copy.simulator.saveTrip}
          </button>

          {saveMessage && (
            <p className="rounded-2xl bg-zinc-100 px-3 py-2 text-center text-sm font-medium text-zinc-700">
              {saveMessage}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

function PricingCard({
  title,
  price,
  items,
  featured = false,
  cta,
  href,
}: {
  title: string;
  price: string;
  items: string[];
  featured?: boolean;
  cta?: string;
  href?: string;
}) {
  return (
    <article
      className={`rounded-3xl border p-5 ${
        featured
          ? "border-white bg-white text-black"
          : "border-white/10 bg-white/5 text-white"
      }`}
    >
      <h3 className="text-lg font-extrabold">{title}</h3>
      <p
        className={`mt-3 text-2xl font-extrabold ${
          featured ? "text-black" : "text-white"
        }`}
      >
        {price}
      </p>
      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li
            key={item}
            className={`flex gap-3 text-sm leading-6 ${
              featured ? "text-zinc-700" : "text-zinc-300"
            }`}
          >
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      {cta && href && (
        <Link
          href={href}
          className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-black px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          {cta}
        </Link>
      )}
    </article>
  );
}

function BudgetDistribution({
  title,
  items,
  total,
}: {
  title: string;
  items: DistributionItem[];
  total: number;
}) {
  return (
    <div className="mb-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-700">
          {title}
        </h3>
        <span className="text-sm font-extrabold text-black">
          {eur.format(total)}
        </span>
      </div>
      <div className="grid items-center gap-4 sm:grid-cols-[0.85fr_1.15fr]">
        <div className="h-40 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={items}
                dataKey="value"
                nameKey="label"
                innerRadius={42}
                outerRadius={68}
                paddingAngle={2}
                stroke="#ffffff"
                strokeWidth={2}
              >
                {items.map((item) => (
                  <Cell key={item.label} fill={item.color} />
                ))}
              </Pie>
              <Tooltip
                cursor={{ fill: "transparent" }}
                formatter={(value) => eur.format(Number(value))}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="grid gap-2">
          {items.map((item) => {
            const share = total > 0 ? (item.value / total) * 100 : 0;

            return (
              <div
                key={item.label}
                className="grid grid-cols-[1fr_auto] items-center gap-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-zinc-300"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-semibold text-zinc-700">
                    {item.label}
                  </span>
                </div>
                <span className="font-bold text-black">
                  {Math.round(share)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  copy,
  onChange,
}: {
  label: string;
  value: CityKey;
  copy: LandingCopy;
  onChange: (value: CityKey) => void;
}) {
  return (
    <label>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as CityKey)}
        className="h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-black"
      >
        {cityKeys.map((city) => (
          <option key={city} value={city}>
            {copy.simulator.cities[city]}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumberField({
  field,
  label,
  value,
  onChange,
  suffix,
  className = "",
}: {
  field: NumericSimulatorField;
  label: string;
  value: number;
  onChange: (key: NumericSimulatorField, value: number) => void;
  suffix?: string;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <div className="relative">
        <input
          type="number"
          min={0}
          value={value}
          onChange={(event) => onChange(field, Number(event.target.value))}
          className="h-11 w-full rounded-2xl border border-zinc-300 px-3 pr-12 text-sm outline-none transition focus:border-black"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-400">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-xl font-extrabold">{value}</p>
    </div>
  );
}
