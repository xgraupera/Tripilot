"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  AlertTriangle,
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
import {
  ANALYTICS_CONSENT_EVENT,
  hasAnalyticsConsent,
  trackEvent,
} from "@/lib/analytics";
import { getGuidesIndexPath, getSeoGuidePath } from "@/lib/seoGuideRoutes";

type CityKey =
  | "madrid"
  | "barcelona"
  | "london"
  | "paris"
  | "newYork"
  | "tokyo"
  | "bangkok"
  | "mexicoCity"
  | "lisbon"
  | "vietnam"
  | "thailand"
  | "japan"
  | "bali"
  | "seoul"
  | "taiwan"
  | "colombia";

type SimulatorState = {
  origin: CityKey;
  destination: CityKey;
  lifestyle: LifestyleKey;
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
  "origin" | "destination" | "lifestyle"
>;

type LifestyleKey = "budget" | "normal" | "comfortable";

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

type BiggestCost = {
  label: string;
  value: number;
  share: number;
};

const PENDING_SIMULATION_KEY = "tripilot.pendingSimulation";

const popularGuidesCopy = {
  en: {
    eyebrow: "Destination guides",
    title: "Compare real budgets before you choose the trip.",
    description:
      "Use Tripilot guides to sanity-check popular destinations, then run the simulator with your own days, travelers, and budget.",
    viewAll: "View all guides",
    readGuide: "Read guide",
    cards: [
      {
        slug: "cost-of-living-bali",
        title: "Cost of Living in Bali",
        text: "Rent, food, scooters, cafes, and monthly lifestyle costs.",
      },
      {
        slug: "budget-thailand-1-month",
        title: "Thailand 1 Month Budget",
        text: "A practical monthly budget for islands, cities, and internal travel.",
      },
      {
        slug: "is-japan-expensive",
        title: "Is Japan Expensive?",
        text: "See which Japan costs matter most before you book the route.",
      },
      {
        slug: "cost-of-living-lisbon",
        title: "Cost of Living in Lisbon",
        text: "Monthly rent, food, transport, and leisure estimates.",
      },
      {
        slug: "cost-of-living-vietnam",
        title: "Cost of Living in Vietnam",
        text: "Housing, meals, transport, and travel costs for a realistic stay.",
      },
      {
        slug: "cost-of-living-mexico-city",
        title: "Cost of Living in Mexico City",
        text: "Estimate CDMX rent, food, rideshares, and lifestyle costs.",
      },
    ],
  },
  es: {
    eyebrow: "Guías por destino",
    title: "Compara presupuestos reales antes de elegir viaje.",
    description:
      "Usa las guías de Tripilot para validar destinos populares y después ajusta el simulador con tus días, viajeros y presupuesto.",
    viewAll: "Ver todas las guías",
    readGuide: "Leer guía",
    cards: [
      {
        slug: "cost-of-living-bali",
        title: "Coste de vida en Bali",
        text: "Alquiler, comida, scooter, cafés y costes mensuales de estilo de vida.",
      },
      {
        slug: "budget-thailand-1-month",
        title: "Presupuesto para 1 mes en Tailandia",
        text: "Un presupuesto práctico para islas, ciudades y transporte interno.",
      },
      {
        slug: "is-japan-expensive",
        title: "¿Japón es caro?",
        text: "Comprueba qué costes pesan más antes de reservar la ruta.",
      },
      {
        slug: "cost-of-living-lisbon",
        title: "Coste de vida en Lisboa",
        text: "Estimaciones de alquiler, comida, transporte y ocio mensual.",
      },
      {
        slug: "cost-of-living-vietnam",
        title: "Coste de vida en Vietnam",
        text: "Vivienda, comidas, transporte y gastos realistas para una estancia.",
      },
      {
        slug: "cost-of-living-mexico-city",
        title: "Coste de vida en Ciudad de México",
        text: "Estima alquiler, comida, rideshares y estilo de vida en CDMX.",
      },
    ],
  },
} satisfies Record<
  "en" | "es",
  {
    eyebrow: string;
    title: string;
    description: string;
    viewAll: string;
    readGuide: string;
    cards: Array<{ slug: string; title: string; text: string }>;
  }
>;

const whyBudgetsFailCopy = {
  en: {
    eyebrow: "Why budgets fail",
    title: "Most trips go over budget in boring places.",
    description:
      "It is rarely one dramatic mistake. The plan usually breaks through repeated daily choices that looked harmless before booking.",
    mistakes: [
      "Accommodation is booked late and takes too much of the budget.",
      "Daily coffees, coworking, and small snacks repeat for weeks.",
      "Transport between cities is guessed instead of planned.",
      "Western food and social plans become the default.",
    ],
  },
  es: {
    eyebrow: "Por qué fallan los presupuestos",
    title: "La mayoría de viajes se pasan de presupuesto en cosas normales.",
    description:
      "Casi nunca es un único error enorme. El plan suele romperse por decisiones diarias repetidas que antes de reservar parecían inofensivas.",
    mistakes: [
      "El alojamiento se reserva tarde y ocupa demasiado presupuesto.",
      "Cafés, coworking y snacks pequeños se repiten durante semanas.",
      "El transporte entre ciudades se estima a ojo en vez de planificarlo.",
      "La comida occidental y los planes sociales se vuelven la norma.",
    ],
  },
} satisfies Record<
  "en" | "es",
  { eyebrow: string; title: string; description: string; mistakes: string[] }
>;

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
  "lisbon",
  "vietnam",
  "thailand",
  "japan",
  "bali",
  "seoul",
  "taiwan",
  "colombia",
];

const originKeys: CityKey[] = [
  "madrid",
  "barcelona",
  "london",
  "paris",
  "newYork",
  "lisbon",
  "mexicoCity",
  "tokyo",
  "bangkok",
  "seoul",
];

const destinationKeys: CityKey[] = [
  "bali",
  "thailand",
  "bangkok",
  "japan",
  "tokyo",
  "lisbon",
  "vietnam",
  "mexicoCity",
  "seoul",
  "colombia",
  "taiwan",
  "madrid",
  "barcelona",
  "london",
  "paris",
  "newYork",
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
  lisbon: {
    flightZone: "europe",
    travelArea: "schengen",
    accommodationPerNight: 120,
    mealsPerDay: 40,
    localTransportPerDay: 8,
    extrasPerDay: 18,
    activities: 150,
    internalTransport: 90,
    latitude: 38.7223,
    longitude: -9.1393,
  },
  vietnam: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 55,
    mealsPerDay: 20,
    localTransportPerDay: 7,
    extrasPerDay: 12,
    activities: 140,
    internalTransport: 220,
    latitude: 16.0471,
    longitude: 108.2068,
  },
  thailand: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 62,
    mealsPerDay: 23,
    localTransportPerDay: 7,
    extrasPerDay: 13,
    activities: 165,
    internalTransport: 220,
    latitude: 15.87,
    longitude: 100.9925,
  },
  japan: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 120,
    mealsPerDay: 42,
    localTransportPerDay: 13,
    extrasPerDay: 17,
    activities: 230,
    internalTransport: 320,
    latitude: 35.6762,
    longitude: 139.6503,
  },
  bali: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 85,
    mealsPerDay: 26,
    localTransportPerDay: 9,
    extrasPerDay: 18,
    activities: 190,
    internalTransport: 120,
    latitude: -8.3405,
    longitude: 115.092,
  },
  seoul: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 115,
    mealsPerDay: 38,
    localTransportPerDay: 10,
    extrasPerDay: 22,
    activities: 220,
    internalTransport: 190,
    latitude: 37.5665,
    longitude: 126.978,
  },
  taiwan: {
    flightZone: "asia",
    travelArea: "asia",
    accommodationPerNight: 90,
    mealsPerDay: 30,
    localTransportPerDay: 8,
    extrasPerDay: 16,
    activities: 170,
    internalTransport: 160,
    latitude: 25.033,
    longitude: 121.5654,
  },
  colombia: {
    flightZone: "america",
    travelArea: "america",
    accommodationPerNight: 65,
    mealsPerDay: 22,
    localTransportPerDay: 7,
    extrasPerDay: 14,
    activities: 160,
    internalTransport: 210,
    latitude: 4.711,
    longitude: -74.0721,
  },
};

const flightBaseByZone = {
  spain: { spain: 90, europe: 160, america: 650, asia: 830 },
  europe: { spain: 160, europe: 170, america: 620, asia: 780 },
  america: { spain: 650, europe: 620, america: 240, asia: 980 },
  asia: { spain: 830, europe: 780, america: 980, asia: 180 },
};

const lifestyleProfiles: Record<
  LifestyleKey,
  {
    accommodation: number;
    meals: number;
    localTransport: number;
    extras: number;
    activities: number;
    intercity: number;
    bufferPercent: number;
    budgetMultiplier: number;
  }
> = {
  budget: {
    accommodation: 0.76,
    meals: 0.78,
    localTransport: 0.86,
    extras: 0.65,
    activities: 0.72,
    intercity: 0.85,
    bufferPercent: 5,
    budgetMultiplier: 1.18,
  },
  normal: {
    accommodation: 1,
    meals: 1,
    localTransport: 1,
    extras: 1,
    activities: 1,
    intercity: 1,
    bufferPercent: 5,
    budgetMultiplier: 1.22,
  },
  comfortable: {
    accommodation: 1.32,
    meals: 1.24,
    localTransport: 1.18,
    extras: 1.38,
    activities: 1.28,
    intercity: 1.18,
    bufferPercent: 8,
    budgetMultiplier: 1.25,
  },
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
  days: number,
  lifestyle: LifestyleKey = "normal"
) {
  if (origin === destination || days < 5) return 0;

  const destinationProfile = cityProfiles[destination];
  const lifestyleProfile = lifestyleProfiles[lifestyle];
  const sameZone =
    cityProfiles[origin].flightZone === destinationProfile.flightZone;
  const durationFactor = days >= 14 ? 1 : days >= 10 ? 0.75 : 0.45;
  const routeFactor = sameZone ? 0.7 : 1;
  const travelerFactor = 0.5 + travelers * 0.25;

  return Math.round(
    destinationProfile.internalTransport *
      durationFactor *
      routeFactor *
      travelerFactor *
      lifestyleProfile.intercity
  );
}

function buildSimulationDefaults(
  origin: CityKey,
  destination: CityKey,
  travelers: number,
  days: number,
  lifestyle: LifestyleKey = "normal"
): SimulatorState {
  const profile = cityProfiles[destination];
  const lifestyleProfile = lifestyleProfiles[lifestyle];
  const nights = getNightCount(days);
  const rooms = getRoomCount(travelers);
  const flights = getFlightEstimate(origin, destination) * travelers;
  const accommodationPerNight = Math.round(
    profile.accommodationPerNight * lifestyleProfile.accommodation
  );
  const mealsPerDay = Math.round(profile.mealsPerDay * lifestyleProfile.meals);
  const localTransportPerDay = Math.round(
    profile.localTransportPerDay * lifestyleProfile.localTransport
  );
  const extrasPerDay = Math.round(profile.extrasPerDay * lifestyleProfile.extras);
  const accommodation = accommodationPerNight * nights * rooms;
  const transport = getIntercityTransport(
    origin,
    destination,
    travelers,
    days,
    lifestyle
  );
  const activities = scaleGroupCost(
    profile.activities * lifestyleProfile.activities,
    travelers
  );
  const routeRequirements = getRouteRequirements(origin, destination, days);
  const insuranceAndDocuments =
    routeRequirements.insuranceAndDocuments * travelers;
  const daily =
    (mealsPerDay + localTransportPerDay + extrasPerDay) *
    travelers *
    days;
  const fixed =
    flights +
    accommodation +
    transport +
    activities +
    insuranceAndDocuments;
  const suggestedBudget =
    Math.ceil(((fixed + daily) * lifestyleProfile.budgetMultiplier) / 100) * 100;

  return {
    origin,
    destination,
    lifestyle,
    travelers,
    days,
    budget: suggestedBudget,
    flights,
    accommodationPerNight,
    transport,
    activities,
    insurance: insuranceAndDocuments,
    mealsPerDay,
    localTransportPerDay,
    extrasPerDay,
    bufferPercent: lifestyleProfile.bufferPercent,
  };
}

const initialSimulation = buildSimulationDefaults(
  "madrid",
  "tokyo",
  2,
  14,
  "normal"
);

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

function amountBand(value: number) {
  const normalized = Math.max(0, Math.round(value));

  if (normalized < 500) return "0-499";
  if (normalized < 1000) return "500-999";
  if (normalized < 2000) return "1000-1999";
  if (normalized < 4000) return "2000-3999";
  if (normalized < 8000) return "4000-7999";
  return "8000+";
}

function simulatorAnalyticsPayload(
  locale: string,
  simulation: SimulatorState,
  result: SimulationResult,
  source: string
) {
  return {
    source,
    locale,
    origin: simulation.origin,
    destination: simulation.destination,
    travelers: simulation.travelers,
    days: simulation.days,
    risk: result.riskLabel,
    budget_band: amountBand(simulation.budget),
    forecast_band: amountBand(result.projectedTotal),
    margin_band: amountBand(Math.abs(result.remaining)),
    over_budget: result.remaining < 0,
  };
}

function getBiggestCost(
  copy: LandingCopy,
  simulation: SimulatorState,
  result: SimulationResult
): BiggestCost {
  const items = [
    {
      label: copy.simulator.riskCategories.flights,
      value: simulation.flights,
    },
    {
      label: copy.simulator.riskCategories.accommodation,
      value: result.accommodation,
    },
    {
      label: copy.simulator.riskCategories.meals,
      value: simulation.mealsPerDay * simulation.travelers * simulation.days,
    },
    {
      label: copy.simulator.riskCategories.localTransport,
      value:
        simulation.localTransportPerDay *
        simulation.travelers *
        simulation.days,
    },
    {
      label: copy.simulator.riskCategories.extras,
      value: simulation.extrasPerDay * simulation.travelers * simulation.days,
    },
    {
      label: copy.simulator.riskCategories.transport,
      value: simulation.transport,
    },
    {
      label: copy.simulator.riskCategories.activities,
      value: simulation.activities,
    },
    {
      label: copy.simulator.riskCategories.insurance,
      value: simulation.insurance,
    },
  ].sort((a, b) => b.value - a.value);

  const biggest = items[0] ?? { label: "", value: 0 };
  return {
    ...biggest,
    share:
      result.projectedTotal > 0
        ? Math.round((biggest.value / result.projectedTotal) * 100)
        : 0,
  };
}

async function persistSimulation(payload: PendingSimulation, locale = "en") {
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
    body: JSON.stringify({
      tripId: trip.id,
      locale,
      categories: payload.categories,
    }),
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
  const [leadEmail, setLeadEmail] = useState("");
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadMessage, setLeadMessage] = useState("");
  const [leadMessageType, setLeadMessageType] = useState<"ok" | "error">("ok");
  const simulatorUsedTracked = useRef(false);
  const resultSeenTracked = useRef(false);
  const simulatorFieldTracked = useRef<Set<string>>(new Set());
  const leadCaptureStartedTracked = useRef(false);

  const segments = pathname?.split("/") || [];
  const locale = segments[1] === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.landing;
  const popularGuides = popularGuidesCopy[locale];
  const budgetFailures = whyBudgetsFailCopy[locale];

  function withLocale(path: string) {
    if (!path.startsWith("/")) path = "/" + path;
    return `/${locale}${path}`;
  }

  async function submitBudgetPlanLead() {
    const biggestCost = getBiggestCost(copy, simulation, result);
    trackEvent("lead_capture_submit_clicked", {
      ...simulatorAnalyticsPayload(
        locale,
        simulation,
        result,
        "landing_email_capture"
      ),
      form: "budget_plan_email_capture",
      email_provided: leadEmail.trim().length > 0,
    });
    setLeadSaving(true);
    setLeadMessage("");

    try {
      const res = await fetch("/api/leads/budget-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: leadEmail,
          locale,
          source: "landing_simulator",
          origin: copy.simulator.cities[simulation.origin],
          destination: copy.simulator.cities[simulation.destination],
          lifestyle: simulation.lifestyle,
          travelers: simulation.travelers,
          days: simulation.days,
          budget: simulation.budget,
          estimatedTotal: result.projectedTotal,
          remaining: result.remaining,
          risk: copy.simulator.risk[result.riskLabel],
          biggestCategory: biggestCost.label,
          biggestCategoryShare: biggestCost.share,
          dailyPerPerson: result.dailyPerTraveler,
        }),
      });

      if (!res.ok) {
        setLeadMessageType("error");
        const data = await res.json().catch(() => ({}));
        trackEvent("lead_capture_submit_failed", {
          ...simulatorAnalyticsPayload(
            locale,
            simulation,
            result,
            "landing_email_capture"
          ),
          form: "budget_plan_email_capture",
          error_type:
            res.status === 400 && data?.error === "Invalid email"
              ? "invalid_email"
              : "server_error",
          status_code: res.status,
        });
        setLeadMessage(
          res.status === 400 && data?.error === "Invalid email"
            ? copy.simulator.emailInvalid
            : copy.simulator.emailError
        );
        return;
      }

      trackEvent("email_submitted", {
        ...simulatorAnalyticsPayload(
          locale,
          simulation,
          result,
          "landing_email_capture"
        ),
        biggest_category: biggestCost.label,
        biggest_category_share: biggestCost.share,
      });
      setLeadMessageType("ok");
      setLeadMessage(copy.simulator.emailSuccess);
    } catch {
      trackEvent("lead_capture_submit_failed", {
        ...simulatorAnalyticsPayload(
          locale,
          simulation,
          result,
          "landing_email_capture"
        ),
        form: "budget_plan_email_capture",
        error_type: "network_error",
      });
      setLeadMessageType("error");
      setLeadMessage(copy.simulator.emailError);
    } finally {
      setLeadSaving(false);
    }
  }

  function loginRedirect() {
    const callbackUrl = encodeURIComponent(`/${locale}/?saveSimulation=1`);
    router.push(`/${locale}/login?callbackUrl=${callbackUrl}`);
  }

  function trackSimulatorUse(source: string) {
    if (simulatorUsedTracked.current) return;
    const payload = simulatorAnalyticsPayload(locale, simulation, result, source);
    const didTrack = trackEvent("simulator_started", payload);
    if (!didTrack) return;

    simulatorUsedTracked.current = true;
    trackEvent("simulator_used", payload);
    trackEvent("simulator_completed", payload);
  }

  function trackSimulatorFieldChange(field: keyof SimulatorState, source: string) {
    const fieldName = String(field);
    if (simulatorFieldTracked.current.has(fieldName)) return;

    const didTrack = trackEvent("simulator_field_changed", {
      ...simulatorAnalyticsPayload(locale, simulation, result, source),
      field: fieldName,
    });
    if (didTrack) simulatorFieldTracked.current.add(fieldName);
  }

  function trackLeadCaptureStarted() {
    if (leadCaptureStartedTracked.current) return;

    const didTrack = trackEvent("lead_capture_started", {
      ...simulatorAnalyticsPayload(
        locale,
        simulation,
        result,
        "landing_email_capture"
      ),
      form: "budget_plan_email_capture",
    });
    if (didTrack) leadCaptureStartedTracked.current = true;
  }

  function changeSimulatorExpanded(nextExpanded: boolean, source: string) {
    if (expanded !== nextExpanded) {
      trackEvent(
        nextExpanded ? "simulator_details_opened" : "simulator_details_closed",
        simulatorAnalyticsPayload(locale, simulation, result, source)
      );
    }

    setExpanded(nextExpanded);
  }

  function updateField<K extends keyof SimulatorState>(
    key: K,
    value: SimulatorState[K]
  ) {
    trackSimulatorUse(`field_${String(key)}`);
    trackSimulatorFieldChange(key, "manual_field_change");
    setSimulation((current) => ({ ...current, [key]: value }));
  }

  function applyRouteDefaults(next: Partial<SimulatorState>) {
    trackSimulatorUse("route_defaults");
    (Object.keys(next) as Array<keyof SimulatorState>).forEach((field) => {
      trackSimulatorFieldChange(field, "route_defaults");
    });
    setSimulation((current) => {
      const origin = next.origin ?? current.origin;
      const destination = next.destination ?? current.destination;
      const lifestyle = next.lifestyle ?? current.lifestyle;
      const travelers = next.travelers ?? current.travelers;
      const days = next.days ?? current.days;

      return buildSimulationDefaults(origin, destination, travelers, days, lifestyle);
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
    const savePayload = simulatorAnalyticsPayload(
      locale,
      simulation,
      result,
      "landing_simulator"
    );
    trackEvent("save_plan_clicked", savePayload);
    trackEvent("save_trip_clicked", savePayload);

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
      const saved = await persistSimulation(nextPayload, locale);

      if (saved.status === "auth") {
        trackEvent(
          "signup_clicked",
          simulatorAnalyticsPayload(
            locale,
            simulation,
            result,
            "save_trip_auth_redirect"
          )
        );
        setSaveMessage(copy.simulator.loginToSave);
        loginRedirect();
        return;
      }

      if (saved.status === "error") {
        setSaveMessage(copy.simulator.saveError);
        return;
      }

      window.localStorage.removeItem(PENDING_SIMULATION_KEY);
      trackEvent(
        "trip_created",
        simulatorAnalyticsPayload(locale, simulation, result, "landing_simulator")
      );
      trackEvent(
        "trip_created_from_simulator",
        simulatorAnalyticsPayload(locale, simulation, result, "landing_simulator")
      );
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

  useEffect(() => {
    function trackInitialResult() {
      if (resultSeenTracked.current || !hasAnalyticsConsent()) return;

      const didTrack = trackEvent("landing_view", {
        locale,
        source: "landing",
      });
      if (!didTrack) return;

      resultSeenTracked.current = true;
      trackEvent(
        "result_seen",
        simulatorAnalyticsPayload(locale, simulation, result, "landing_initial")
      );
    }

    trackInitialResult();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, trackInitialResult);

    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, trackInitialResult);
    };
  }, [locale, result, simulation]);

  return (
    <main className="tripilot-landing -mt-[env(safe-area-inset-top)] min-h-screen bg-black pt-[env(safe-area-inset-top)] text-black">
        <section
          className="border-b border-black bg-black text-white"
          data-analytics-section="landing_hero"
          data-analytics-index="1"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 md:px-10 lg:px-12">
            <Link href={`/${locale}`} className="flex items-center gap-3 py-3">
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
            </Link>

            <nav className="hidden items-center gap-2 text-sm font-semibold text-zinc-300 md:flex">
              <Link
                href={withLocale("/about")}
                data-analytics-cta="nav_about"
                data-analytics-event="navigation_clicked"
                className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {t.aboutUs}
              </Link>
              <Link
                href={withLocale("/contact")}
                data-analytics-cta="nav_contact"
                data-analytics-event="navigation_clicked"
                className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {t.contact}
              </Link>
              <Link
                href={`/${locale === "es" ? "en" : "es"}`}
                data-analytics-cta="nav_language_toggle"
                data-analytics-event="navigation_clicked"
                className="rounded-full border border-white/15 px-4 py-2 transition hover:bg-white/10 hover:text-white"
              >
                {locale === "es" ? "EN" : "ES"}
              </Link>
              <Link
                href={withLocale("/login")}
                data-analytics-cta="nav_login"
                data-analytics-event="navigation_clicked"
                className="rounded-full bg-white px-4 py-2 text-black transition hover:bg-zinc-200"
              >
                {t.auth.loginButton}
              </Link>
            </nav>

            <nav className="ml-auto flex shrink-0 items-center gap-2 text-xs font-semibold text-zinc-200 md:hidden">
              <Link
                href={`/${locale === "es" ? "en" : "es"}`}
                data-analytics-cta="mobile_language_toggle"
                data-analytics-event="navigation_clicked"
                className="inline-flex h-10 min-w-10 items-center justify-center rounded-full border border-white/15 px-3 transition hover:bg-white/10 hover:text-white"
              >
                {locale === "es" ? "EN" : "ES"}
              </Link>
              <Link
                href={withLocale("/login")}
                data-analytics-cta="mobile_login"
                data-analytics-event="navigation_clicked"
                className="inline-flex h-10 items-center justify-center rounded-full bg-white px-4 font-bold text-black transition hover:bg-zinc-200"
              >
                {t.auth.loginButton}
              </Link>
            </nav>
          </div>

          <div className="mx-auto grid min-h-[78vh] max-w-7xl items-start gap-12 px-6 pb-14 pt-8 md:grid-cols-[0.9fr_1.1fr] md:px-10 lg:px-12">
            <div className="space-y-7">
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
                  onClick={() => {
                    trackSimulatorUse("hero_simulate_cta");
                    changeSimulatorExpanded(true, "hero_simulate_cta");
                  }}
                  data-analytics-cta="hero_simulate"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition hover:bg-zinc-200"
                >
                  <Calculator className="h-4 w-4" />
                  {copy.hero.simulateCta}
                </button>
                <button
                  onClick={() => {
                    changeSimulatorExpanded(true, "hero_save_plan_cta");
                    void saveSimulationTrip();
                  }}
                  disabled={savingSimulation}
                  data-analytics-cta="hero_save_plan"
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
              onExpandedChange={changeSimulatorExpanded}
              simulation={simulation}
              updateField={updateField}
              applyRouteDefaults={applyRouteDefaults}
              result={result}
              simulatorFields={simulatorFields}
              savingSimulation={savingSimulation}
              saveMessage={saveMessage}
              leadEmail={leadEmail}
              setLeadEmail={setLeadEmail}
              leadSaving={leadSaving}
              leadMessage={leadMessage}
              leadMessageType={leadMessageType}
              onLeadCaptureStarted={trackLeadCaptureStarted}
              onSubmitBudgetPlanLead={submitBudgetPlanLead}
              onSaveSimulation={() => saveSimulationTrip()}
            />
          </div>
        </section>

        <section
          className="border-b border-zinc-200 bg-white px-6 py-14 md:px-10"
          data-analytics-section="landing_value_cards"
          data-analytics-index="3"
        >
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
                <item.icon className="mb-6 h-6 w-6 text-black" />
                <h2 className="mb-3 text-xl font-bold">{item.title}</h2>
                <p className="leading-7 text-zinc-600">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="border-b border-zinc-200 bg-zinc-50 px-6 py-14 md:px-10"
          data-analytics-section="landing_guides"
          data-analytics-index="4"
        >
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
                {popularGuides.eyebrow}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">
                {popularGuides.title}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-8 text-zinc-600">
                {popularGuides.description}
              </p>
              <Link
                href={getGuidesIndexPath(locale)}
                data-analytics-cta="view_all_guides"
                className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                {popularGuides.viewAll}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {popularGuides.cards.map((guide) => (
                <Link
                  key={guide.slug}
                  href={getSeoGuidePath(locale, guide.slug)}
                  data-analytics-cta={`guide_${guide.slug}`}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-black"
                >
                  <h3 className="text-lg font-extrabold leading-7">
                    {guide.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">
                    {guide.text}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-black">
                    {popularGuides.readGuide}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section
          className="border-b border-zinc-200 bg-white px-6 py-14 md:px-10"
          data-analytics-section="landing_budget_failures"
          data-analytics-index="5"
        >
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-start">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
                {budgetFailures.eyebrow}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">
                {budgetFailures.title}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-8 text-zinc-600">
                {budgetFailures.description}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {budgetFailures.mistakes.map((mistake) => (
                <div
                  key={mistake}
                  className="flex gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-5"
                >
                  <AlertIcon />
                  <p className="text-sm font-semibold leading-6 text-zinc-700">
                    {mistake}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className="bg-black px-6 py-16 text-white md:px-10"
          data-analytics-section="landing_pricing"
          data-analytics-index="6"
        >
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
                items={copy.pricing.free.items}
              />
              <PricingCard
                title={copy.pricing.trip.title}
                items={copy.pricing.trip.items}
              />
              <PricingCard
                featured
                title={copy.pricing.premium.title}
                items={copy.pricing.premium.items}
                cta={copy.pricing.cta}
                href={withLocale("/profile")}
                onCtaClick={() =>
                  trackEvent("pricing_clicked", {
                    locale,
                    plan: "premium",
                    source: "landing",
                  })
                }
              />
            </div>
          </div>
        </section>

        <section
          className="bg-zinc-50 px-6 py-14 md:px-10"
          data-analytics-section="landing_product_flow"
          data-analytics-index="7"
        >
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
  );
}

function TripSimulator({
  copy,
  expanded,
  onExpandedChange,
  simulation,
  updateField,
  applyRouteDefaults,
  result,
  simulatorFields,
  savingSimulation,
  saveMessage,
  leadEmail,
  setLeadEmail,
  leadSaving,
  leadMessage,
  leadMessageType,
  onLeadCaptureStarted,
  onSubmitBudgetPlanLead,
  onSaveSimulation,
}: {
  copy: LandingCopy;
  expanded: boolean;
  onExpandedChange: (value: boolean, source: string) => void;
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
  leadEmail: string;
  setLeadEmail: (value: string) => void;
  leadSaving: boolean;
  leadMessage: string;
  leadMessageType: "ok" | "error";
  onLeadCaptureStarted: () => void;
  onSubmitBudgetPlanLead: () => void;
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
  const resultTone =
    result.riskLabel === "controlled"
      ? "border-emerald-200 bg-emerald-50"
      : result.riskLabel === "tight"
        ? "border-amber-200 bg-amber-50"
        : "border-red-200 bg-red-50";
  const resultAmount = eur.format(Math.abs(result.remaining));
  const resultMessage = copy.simulator.resultText[result.riskLabel].replace(
    "{{amount}}",
    resultAmount
  );
  const biggestCost = getBiggestCost(copy, simulation, result);
  const biggestRiskMessage = copy.simulator.biggestRisk
    .replace("{{category}}", biggestCost.label)
    .replace("{{share}}", String(biggestCost.share));

  const distribution: DistributionItem[] = [
    {
      label: copy.simulator.distribution.flights,
      value: simulation.flights,
      color: "#073447",
    },
    {
      label: copy.simulator.distribution.accommodation,
      value: result.accommodation,
      color: "#0b5366",
    },
    {
      label: copy.simulator.distribution.daily,
      value: result.dailyTotal,
      color: "#0e7490",
    },
    {
      label: copy.simulator.distribution.transport,
      value: simulation.transport,
      color: "#1496af",
    },
    {
      label: copy.simulator.distribution.activities,
      value: simulation.activities,
      color: "#41b8c9",
    },
    {
      label: copy.simulator.distribution.insurance,
      value: simulation.insurance,
      color: "#8bd7df",
    },
    {
      label: copy.simulator.distribution.buffer,
      value: result.buffer,
      color: "#c9e6ed",
    },
  ].filter((item) => item.value > 0);

  return (
    <aside
      id="trip-simulator"
      data-analytics-section="landing_simulator"
      data-analytics-index="2"
      className="rounded-3xl border border-zinc-700 bg-white p-4 text-black shadow-2xl md:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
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

      <div className={`mb-5 rounded-2xl border p-4 ${resultTone}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${riskTone}`}>
            {copy.simulator.risk[result.riskLabel]}
          </span>
          <p className="text-base font-extrabold text-zinc-950">
            {copy.simulator.resultTitle[result.riskLabel]}
          </p>
        </div>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          {resultMessage}
        </p>
        <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-sm font-semibold leading-6 text-zinc-900">
          {biggestRiskMessage}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label={copy.simulator.fields.origin}
          value={simulation.origin}
          copy={copy}
          options={originKeys}
          onChange={(value) => applyRouteDefaults({ origin: value })}
        />
        <SelectField
          label={copy.simulator.fields.destination}
          value={simulation.destination}
          copy={copy}
          options={destinationKeys}
          onChange={(value) => applyRouteDefaults({ destination: value })}
        />
        <NumberField
          field="travelers"
          label={copy.simulator.fields.travelers}
          value={simulation.travelers}
          onChange={(_, value) => applyRouteDefaults({ travelers: value })}
          min={1}
        />
        <NumberField
          field="days"
          label={copy.simulator.fields.days}
          value={simulation.days}
          onChange={(_, value) => applyRouteDefaults({ days: value })}
          min={1}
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

      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {copy.simulator.lifestyleTitle}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {(["budget", "normal", "comfortable"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => applyRouteDefaults({ lifestyle: option })}
              className={`min-h-11 rounded-2xl border px-2 text-sm font-bold transition ${
                simulation.lifestyle === option
                  ? "border-black bg-black text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-black"
              }`}
            >
              {copy.simulator.lifestyle[option]}
            </button>
          ))}
        </div>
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
          label={copy.simulator.metrics.dailyPerson}
          value={eur.format(result.dailyPerTraveler)}
        />
      </div>

      <div
        className="mb-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4"
        data-analytics-form="budget_plan_email_capture"
      >
        <p className="text-sm font-extrabold text-black">
          {copy.simulator.emailTitle}
        </p>
        <p className="mt-1 text-sm leading-6 text-zinc-600">
          {copy.simulator.emailDescription}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            type="email"
            value={leadEmail}
            data-analytics-field="email"
            onFocus={onLeadCaptureStarted}
            onChange={(event) => setLeadEmail(event.target.value)}
            placeholder={copy.simulator.emailPlaceholder}
            className="h-11 min-w-0 rounded-2xl border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-black"
          />
          <button
            type="button"
            onClick={onSubmitBudgetPlanLead}
            disabled={leadSaving}
            data-analytics-cta="email_plan_submit"
            data-analytics-event="lead_capture_cta_clicked"
            className="inline-flex h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            {leadSaving ? copy.simulator.emailSaving : copy.simulator.emailCta}
          </button>
        </div>
        {leadMessage && (
          <p
            className={`mt-3 rounded-xl px-3 py-2 text-sm font-medium ${
              leadMessageType === "ok"
                ? "bg-emerald-50 text-emerald-800"
                : "bg-red-50 text-red-700"
            }`}
          >
            {leadMessage}
          </p>
        )}
      </div>

      <button
        onClick={() =>
          onExpandedChange(!expanded, "simulator_details_button")
        }
        data-analytics-cta="simulator_toggle_details"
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
            data-analytics-cta="simulator_save_plan"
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
  items,
  featured = false,
  cta,
  href,
  onCtaClick,
}: {
  title: string;
  items: string[];
  featured?: boolean;
  cta?: string;
  href?: string;
  onCtaClick?: () => void;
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
          onClick={onCtaClick}
          data-analytics-cta={featured ? "pricing_premium" : "pricing_plan"}
          className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-black px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          {cta}
        </Link>
      )}
    </article>
  );
}

function AlertIcon() {
  return (
    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black text-white">
      <AlertTriangle className="h-4 w-4" />
    </span>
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
    <div className="mb-5 rounded-2xl border border-[#c9e6ed] bg-[#f3fbfd] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-[#0a4054]">
          {title}
        </h3>
        <span className="text-sm font-extrabold text-[#073447]">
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
                contentStyle={{
                  borderColor: "#c9e6ed",
                  borderRadius: 12,
                  color: "#073447",
                }}
                itemStyle={{ color: "#073447", fontWeight: 700 }}
                labelStyle={{ color: "#0a4054", fontWeight: 700 }}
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
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#c9e6ed]"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-semibold text-[#0a4054]">
                    {item.label}
                  </span>
                </div>
                <span className="font-bold text-[#073447]">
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
  options = cityKeys,
  onChange,
}: {
  label: string;
  value: CityKey;
  copy: LandingCopy;
  options?: CityKey[];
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
        {options.map((city) => (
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
  min = 0,
  className = "",
}: {
  field: NumericSimulatorField;
  label: string;
  value: number;
  onChange: (key: NumericSimulatorField, value: number) => void;
  suffix?: string;
  min?: number;
  className?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const displayedValue = focused ? draft : String(value);

  function commit(raw: string) {
    const next = raw === "" ? min : Number(raw);
    const normalized = Number.isFinite(next) ? Math.max(min, next) : min;
    setDraft(String(normalized));
    onChange(field, normalized);
  }

  return (
    <label className={className}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <div className="relative">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          value={displayedValue}
          onFocus={() => {
            setFocused(true);
            if (Number(value) === 0) setDraft("");
          }}
          onBlur={(event) => {
            setFocused(false);
            commit(event.target.value);
          }}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            if (raw === "") {
              onChange(field, min);
              return;
            }
            const next = Number(raw);
            if (Number.isFinite(next)) onChange(field, Math.max(min, next));
          }}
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
