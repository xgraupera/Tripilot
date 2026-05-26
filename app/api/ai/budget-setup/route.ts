export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { logAiUsage } from "@/lib/aiUsage";
import { captureAppError } from "@/lib/errorTracking";
import { rateLimit } from "@/lib/rateLimit";

const MODEL = process.env.OPENAI_BUDGET_MODEL || "gpt-5-mini";
const AI_TIMEOUT_MS = 40_000;
const CACHE_TTL_MS = 30 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_CALLS = 8;
const BUDGET_SETUP_VERSION = 12;

const globalForAi = globalThis as unknown as {
  tripilotBudgetSetupCache?: Map<string, { expiresAt: number; value: BudgetSetupResponse }>;
};

const setupCache =
  globalForAi.tripilotBudgetSetupCache ??
  (globalForAi.tripilotBudgetSetupCache = new Map());

const CANONICAL_CATEGORIES = [
  "Flights",
  "Accommodation",
  "Internal Transport",
  "Health",
  "Documentation",
  "Activities",
  "Meals",
  "Technology/SIM",
  "Others",
] as const;

type CanonicalCategory = (typeof CANONICAL_CATEGORIES)[number];

type BudgetSuggestion = {
  category: CanonicalCategory;
  amount: number;
  reason: string;
};

type RouteRelation =
  | "domestic"
  | "same_region"
  | "short_haul"
  | "long_haul"
  | "unknown";

type RouteContextSuggestion = {
  relation: RouteRelation;
  originRegion: string;
  destinationRegion: string;
  sameEconomicArea: boolean;
  requiresSim: boolean;
  requiresDocumentationBudget: boolean;
  requiresHealthBudget: boolean;
  note: string;
};

type DestinationQuality = {
  isPlausibleDestination: boolean;
  confidence: number;
  note: string;
};

type BudgetSetupResponse = {
  source: "ai" | "fallback";
  fit: "fits" | "tight" | "unrealistic";
  summary: string;
  recommendedBudget: number;
  budgetGap: number;
  targetBudget: number;
  routeContext: RouteContextSuggestion;
  destinationQuality: DestinationQuality;
  categories: BudgetSuggestion[];
  warnings: string[];
  errorCode?: "invalid_destination";
};

type BudgetSetupInput = {
  totalBudget: number;
  travelers: number;
  durationDays: number;
  destination?: string;
  origin?: string;
  locale?: string;
  currency?: string;
  travelStyle?: string;
  comfortLevel?: string;
  hasDestinationCoordinates?: boolean;
};

function asNumber(value: unknown, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function getOpenAIKey() {
  return (
    process.env.OPENAI_API_KEY ||
    process.env.OPENAI_KEY ||
    process.env.OPENAI_SECRET_KEY ||
    ""
  );
}

function normalizePlaceText(value = "") {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const EUROPE_SIGNALS = [
  "europe",
  "europa",
  "schengen",
  "spain",
  "espana",
  "madrid",
  "barcelona",
  "italy",
  "italia",
  "rome",
  "roma",
  "france",
  "francia",
  "paris",
  "germany",
  "alemania",
  "deutschland",
  "berlin",
  "munich",
  "munchen",
  "muenchen",
  "nuremberg",
  "nurnberg",
  "bavaria",
  "bayern",
  "austria",
  "vienna",
  "viena",
  "portugal",
  "lisbon",
  "lisboa",
  "porto",
  "netherlands",
  "paises bajos",
  "amsterdam",
  "belgium",
  "belgica",
  "brussels",
  "bruselas",
  "ireland",
  "irlanda",
  "dublin",
  "czech",
  "czechia",
  "chequia",
  "prague",
  "praga",
  "poland",
  "polonia",
  "switzerland",
  "suiza",
  "denmark",
  "dinamarca",
  "sweden",
  "suecia",
  "norway",
  "noruega",
  "greece",
  "grecia",
  "croatia",
  "croacia",
  "hungary",
  "hungria",
  "slovakia",
  "slovaquia",
  "slovenia",
  "romania",
  "bulgaria",
  "estonia",
  "latvia",
  "letonia",
  "lithuania",
  "lituania",
  "luxembourg",
  "luxemburgo",
  "malta",
  "cyprus",
  "chipre",
  "iceland",
  "islandia",
  "united kingdom",
  "reino unido",
  "england",
  "inglaterra",
  "uk",
  "london",
  "londres",
];

const THAILAND_SIGNALS = [
  "bangkok",
  "thailand",
  "tailandia",
  "phuket",
  "chiang mai",
  "krung thep",
  "krungthep",
  "\u0e01\u0e23\u0e38\u0e07\u0e40\u0e17\u0e1e",
  "\u0e1b\u0e23\u0e30\u0e40\u0e17\u0e28\u0e44\u0e17\u0e22",
  "\u0e44\u0e17\u0e22",
];

const ASIA_SIGNALS = [
  "asia",
  "tokyo",
  "tokio",
  "japan",
  "japon",
  "osaka",
  "kyoto",
  "singapore",
  "singapur",
  ...THAILAND_SIGNALS,
];

function detectZone(value = "") {
  const normalized = normalizePlaceText(value);
  if (EUROPE_SIGNALS.some((signal) => normalized.includes(signal))) {
    return "europe";
  }

  if (
    normalized.includes("spain") ||
    normalized.includes("espana") ||
    normalized.includes("españa") ||
    normalized.includes("madrid") ||
    normalized.includes("barcelona") ||
    normalized.includes("rome") ||
    normalized.includes("roma") ||
    normalized.includes("italy") ||
    normalized.includes("italia") ||
    normalized.includes("france") ||
    normalized.includes("francia") ||
    normalized.includes("paris") ||
    normalized.includes("london") ||
    normalized.includes("londres") ||
    normalized.includes("united kingdom") ||
    normalized.includes("reino unido") ||
    normalized.includes("england") ||
    normalized.includes("inglaterra") ||
    normalized.includes("uk") ||
    normalized.includes("dublin") ||
    normalized.includes("ireland") ||
    normalized.includes("irlanda") ||
    normalized.includes("vienna") ||
    normalized.includes("viena") ||
    normalized.includes("austria") ||
    normalized.includes("prague") ||
    normalized.includes("praga") ||
    normalized.includes("czech") ||
    normalized.includes("chequia") ||
    normalized.includes("portugal") ||
    normalized.includes("germany") ||
    normalized.includes("alemania") ||
    normalized.includes("netherlands") ||
    normalized.includes("paises bajos") ||
    normalized.includes("países bajos")
  ) {
    return "europe";
  }

  if (ASIA_SIGNALS.some((signal) => normalized.includes(signal))) {
    return "asia";
  }

  if (
    normalized.includes("tokyo") ||
    normalized.includes("japan") ||
    normalized.includes("japon") ||
    normalized.includes("japón") ||
    normalized.includes("bangkok") ||
    normalized.includes("thailand") ||
    normalized.includes("asia")
  ) {
    return "asia";
  }

  if (
    normalized.includes("new york") ||
    normalized.includes("united states") ||
    normalized.includes("usa") ||
    normalized.includes("america")
  ) {
    return "america";
  }

  return "other";
}

function isSameCountry(origin = "", destination = "") {
  const source = normalizePlaceText(origin);
  const target = normalizePlaceText(destination);
  const countrySignals = [
    ["spain", "espana"],
    ["italy", "italia"],
    ["france", "francia"],
    ["germany", "alemania", "deutschland"],
    ["united kingdom", "reino unido", "england", "inglaterra", "uk"],
    ["ireland", "irlanda"],
    ["austria"],
    ["czech", "czechia", "chequia"],
    ["portugal"],
    ["netherlands", "paises bajos"],
    ["united states", "usa"],
    ["japan", "japon"],
  ];

  if (
    countrySignals.some(
      (signals) =>
        signals.some((signal) => source.includes(signal)) &&
        signals.some((signal) => target.includes(signal))
    )
  ) {
    return true;
  }

  return (
    (source.includes("spain") && target.includes("spain")) ||
    (source.includes("espana") && target.includes("espana")) ||
    (source.includes("españa") && target.includes("españa"))
  );
}

function getRouteContext(input: BudgetSetupInput) {
  const originZone = detectZone(input.origin);
  const destinationZone = detectZone(input.destination);
  return {
    originZone,
    destinationZone,
    intraEurope: originZone === "europe" && destinationZone === "europe",
    sameCountry: isSameCountry(input.origin, input.destination),
  };
}

function buildLocalRouteContext(input: BudgetSetupInput): RouteContextSuggestion {
  const route = getRouteContext(input);
  const sameEconomicArea = route.sameCountry || route.intraEurope;
  const relation: RouteRelation = route.sameCountry
    ? "domestic"
    : sameEconomicArea
      ? "same_region"
      : route.originZone !== "other" && route.originZone === route.destinationZone
        ? "same_region"
        : route.originZone === "other" || route.destinationZone === "other"
          ? "unknown"
          : "long_haul";

  return {
    relation,
    originRegion: route.originZone,
    destinationRegion: route.destinationZone,
    sameEconomicArea,
    requiresSim: !sameEconomicArea && route.originZone !== route.destinationZone,
    requiresDocumentationBudget: !sameEconomicArea,
    requiresHealthBudget: !sameEconomicArea,
    note:
      input.locale === "es"
        ? sameEconomicArea
          ? "Ruta en una zona practica de libre circulacion o bajo coste documental: no se presupuestan visados, seguro medico ni SIM salvo necesidad explicita."
          : "Ruta fuera de una zona practica compartida: la IA debe decidir si hay visado/ETA de pago, seguro medico o SIM segun origen, destino y duracion."
        : sameEconomicArea
          ? "Route in a practical free-movement or low-document-cost area: do not budget visas, medical insurance, or SIM unless explicitly needed."
          : "Route outside a shared practical travel area: AI must decide whether paid visa/ETA, medical insurance, or SIM are needed based on origin, destination, and duration.",
  };
}

function buildTravelRequirementHint(
  input: BudgetSetupInput,
  routeContext: RouteContextSuggestion
) {
  const shortTrip = input.durationDays <= 3;
  const sameArea = routeContext.sameEconomicArea;

  return {
    origin: input.origin || "",
    destination: input.destination || "",
    durationDays: input.durationDays,
    travelers: input.travelers,
    samePracticalTravelArea: sameArea,
    shortTrip,
    documentationRule: sameArea
      ? "Budget 0 for Documentation. No paid visa/ETA/documentation is expected for a short trip inside the same practical free-travel area."
      : "AI must infer paid visa/ETA/document fees from origin and destination. Do not add Documentation just because the trip is international; include it only if a paid travel authorization, visa, permit, or passport-related fee is likely.",
    healthRule: sameArea
      ? "Budget 0 for Health. Do not add medical insurance for a short same-area trip unless the user asks for it."
      : "AI must infer whether travel insurance, vaccines, or medical prep are relevant. Do not add Health by default for every trip.",
    simRule: sameArea
      ? "Budget 0 for Technology/SIM when roaming is normally covered in the same practical travel area."
      : "AI must infer whether roaming/SIM is useful from origin and destination. Do not add SIM by default if roaming is likely included or the trip is very short.",
    uncertaintyRule:
      "If nationality/passport is unknown, use origin as a weak proxy. When uncertain, prefer 0 EUR for visa/health/SIM and add a warning rather than inflating the budget.",
  };
}

function buildLocalDestinationQuality(input: BudgetSetupInput): DestinationQuality {
  const destination = input.destination?.trim() || "";
  const hasEnoughText = destination.replace(/[^\p{L}\s'-]/gu, "").trim().length >= 3;
  const looksLikePlaceholder =
    /^(test|testing|prueba|asdf|qwerty|xxx|hola|hello|destino|destination)$/i.test(
      destination
    );

  return {
    isPlausibleDestination: hasEnoughText && !looksLikePlaceholder,
    confidence:
      input.hasDestinationCoordinates && hasEnoughText && !looksLikePlaceholder
        ? 0.82
        : hasEnoughText && !looksLikePlaceholder
          ? 0.55
          : 0.15,
    note:
      input.locale === "es"
        ? "Validacion local de respaldo; la IA hace la validacion principal."
        : "Local fallback validation; AI performs the main validation.",
  };
}

function enforceRouteCategoryRules(
  estimates: Record<CanonicalCategory, number>,
  input: BudgetSetupInput,
  routeContext: RouteContextSuggestion = buildLocalRouteContext(input)
) {
  const next = { ...estimates };
  const travelers = Math.max(1, input.travelers);

  if (!routeContext.requiresHealthBudget) {
    next.Health = 0;
  }

  if (!routeContext.requiresDocumentationBudget) {
    next.Documentation = 0;
  }

  if (!routeContext.requiresSim) {
    next["Technology/SIM"] = 0;
  }

  if (routeContext.relation === "domestic") {
    next.Flights = Math.min(next.Flights, 90 * travelers);
  }

  const isLongHaul =
    routeContext.relation === "long_haul" ||
    (!routeContext.sameEconomicArea &&
      routeContext.originRegion !== "unknown" &&
      routeContext.destinationRegion !== "unknown" &&
      routeContext.originRegion !== routeContext.destinationRegion);

  if (isLongHaul) {
    const localEstimate = buildCategoryEstimate(input);
    const minimumRoundTripFlights = Math.max(
      Math.round(localEstimate.Flights * 0.9),
      getLongHaulFlightFloor(input, routeContext)
    );
    next.Flights = Math.max(next.Flights || 0, minimumRoundTripFlights);

    if (input.durationDays <= 3) {
      next["Internal Transport"] = 0;
    }
  }

  return next;
}

function getLongHaulFlightFloor(
  input: BudgetSetupInput,
  routeContext: RouteContextSuggestion
) {
  const destination = normalizePlaceText(input.destination || "");
  const travelers = Math.max(1, input.travelers);
  const isAsia =
    routeContext.destinationRegion === "asia" ||
    ASIA_SIGNALS.some((signal) => destination.includes(signal));
  const isJapan =
    destination.includes("japan") ||
    destination.includes("japon") ||
    destination.includes("tokyo") ||
    destination.includes("tokio") ||
    destination.includes("osaka") ||
    destination.includes("kyoto");

  const perTraveler = isJapan ? 680 : isAsia ? 600 : 520;
  return perTraveler * travelers;
}

function getMinimumRecommendedBudget(
  estimates: Record<CanonicalCategory, number>,
  routeContext: RouteContextSuggestion
) {
  const subtotal = Object.values(estimates).reduce((sum, value) => sum + value, 0);
  if (subtotal <= 0) return 0;

  const isLongHaul =
    routeContext.relation === "long_haul" ||
    (!routeContext.sameEconomicArea &&
      routeContext.originRegion !== "unknown" &&
      routeContext.destinationRegion !== "unknown" &&
      routeContext.originRegion !== routeContext.destinationRegion);

  return Math.ceil((subtotal * (isLongHaul ? 1.08 : 1.03)) / 50) * 50;
}

function getDestinationProfile(destination = "") {
  const value = normalizePlaceText(destination);
  const isThailand = THAILAND_SIGNALS.some((signal) => value.includes(signal));
  const premium =
    value.includes("tokyo") ||
    value.includes("tokio") ||
    value.includes("japan") ||
    value.includes("japon") ||
    value.includes("osaka") ||
    value.includes("kyoto") ||
    value.includes("new york") ||
    value.includes("london") ||
    value.includes("paris") ||
    value.includes("singapore") ||
    value.includes("singapur");
  const longHaul =
    premium ||
    isThailand ||
    value.includes("mexico") ||
    value.includes("japan") ||
    value.includes("japon") ||
    value.includes("asia") ||
    value.includes("america");
  const budget =
    isThailand ||
    value.includes("mexico") ||
    value.includes("porto") ||
    value.includes("lisbon");

  if (premium) {
    return {
      flightPerTraveler: longHaul ? 680 : 220,
      nightlyPerRoom: 145,
      dailyPerTraveler: 68,
      transportBase: 180,
      activitiesBase: 210,
    };
  }

  if (budget) {
    return {
      flightPerTraveler: longHaul ? 520 : 170,
      nightlyPerRoom: 78,
      dailyPerTraveler: 38,
      transportBase: 120,
      activitiesBase: 150,
    };
  }

  return {
    flightPerTraveler: longHaul ? 560 : 190,
    nightlyPerRoom: 105,
    dailyPerTraveler: 50,
    transportBase: 140,
    activitiesBase: 170,
  };
}

function buildCategoryEstimate(input: BudgetSetupInput) {
  const profile = getDestinationProfile(input.destination);
  const route = getRouteContext(input);
  const days = Math.max(1, input.durationDays);
  const nights = Math.max(1, days - 1);
  const travelers = Math.max(1, input.travelers);
  const rooms = Math.max(1, Math.ceil(travelers / 2));
  const styleFactor =
    input.travelStyle === "fast" ? 1.12 : input.travelStyle === "slow" ? 0.92 : 1;
  const comfortFactor =
    input.comfortLevel === "comfort"
      ? 1.2
      : input.comfortLevel === "lean"
        ? 0.82
        : 1;
  const shortTripFactor = days <= 2 ? 0.68 : days <= 3 ? 0.82 : 1;
  const routeFactor = route.sameCountry
    ? 0.76
    : route.intraEurope
      ? days <= 3
        ? 0.82
        : 0.88
      : 1;
  const flightPerTraveler = route.sameCountry
    ? 65
    : route.intraEurope
      ? days <= 3
        ? 95
        : 115
      : profile.flightPerTraveler;
  const internalTransportBase = route.sameCountry
    ? profile.transportBase * 0.5
    : route.intraEurope
      ? profile.transportBase * 0.65
      : profile.transportBase;
  const nightlyPerRoom = profile.nightlyPerRoom * routeFactor;
  const dailyPerTraveler = profile.dailyPerTraveler * routeFactor;

  return {
    Flights: Math.round(flightPerTraveler * travelers),
    Accommodation: Math.round(
      nightlyPerRoom * nights * rooms * comfortFactor
    ),
    "Internal Transport":
      days >= 5 ? Math.round(internalTransportBase * styleFactor) : 0,
    Health: route.intraEurope ? 0 : Math.round(35 * travelers),
    Documentation: route.intraEurope ? 0 : Math.round(25 * travelers),
    Activities: Math.round(
      profile.activitiesBase *
        routeFactor *
        shortTripFactor *
        Math.max(0.75, travelers / 2)
    ),
    Meals: Math.round(dailyPerTraveler * travelers * days * comfortFactor),
    "Technology/SIM":
      !route.intraEurope && route.originZone !== route.destinationZone
        ? Math.round(22 * travelers)
        : 0,
    Others: Math.round(
      Math.max(
        route.intraEurope ? (days <= 3 ? 35 : 50) : 80,
        dailyPerTraveler * travelers * days * 0.1
      )
    ),
  } satisfies Record<CanonicalCategory, number>;
}

function scaleToTotal(
  estimates: Record<CanonicalCategory, number>,
  targetTotal: number
) {
  const active = CANONICAL_CATEGORIES.filter((category) => estimates[category] > 0);
  const estimateTotal = active.reduce(
    (sum, category) => sum + estimates[category],
    0
  );

  if (estimateTotal <= 0) return [];

  const categories = active.map((category) => ({
    category,
    amount: Math.max(
      0,
      Math.round((estimates[category] / estimateTotal) * targetTotal)
    ),
    reason: "Scaled from trip details.",
  }));

  const roundedTotal = categories.reduce((sum, item) => sum + item.amount, 0);
  const delta = Math.round(targetTotal - roundedTotal);
  const adjustmentTarget =
    categories.find((item) => item.category === "Others") || categories[0];
  if (adjustmentTarget) {
    adjustmentTarget.amount = Math.max(0, adjustmentTarget.amount + delta);
  }

  return categories.filter((category) => category.amount > 0);
}

function localizedFit(fit: BudgetSetupResponse["fit"], locale?: string) {
  if (locale !== "es") return fit;
  if (fit === "fits") return "encaja";
  if (fit === "tight") return "ajustado";
  return "poco realista";
}

function lowBudgetWarning(input: BudgetSetupInput, recommendedBudget: number) {
  const gap = Math.max(0, Math.round(recommendedBudget - input.totalBudget));
  if (gap <= 0) return "";

  if (input.locale === "es") {
    return `El presupuesto objetivo parece bajo para ${input.travelers} viajero(s) y ${input.durationDays} dia(s). Tripilot estima un minimo mas realista cerca de ${recommendedBudget} ${input.currency || "EUR"}; faltarian unos ${gap} ${input.currency || "EUR"}. Hemos repartido el presupuesto disponible priorizando costes inevitables.`;
  }

  return `The target budget looks low for ${input.travelers} traveler(s) and ${input.durationDays} day(s). Tripilot estimates a more realistic minimum near ${recommendedBudget} ${input.currency || "EUR"}; you are about ${gap} ${input.currency || "EUR"} short. We assign the available budget while prioritizing unavoidable costs.`;
}

function buildFallbackBudget(input: BudgetSetupInput): BudgetSetupResponse {
  const isSpanish = input.locale === "es";
  const route = getRouteContext(input);
  const routeContext = buildLocalRouteContext(input);
  const estimates = enforceRouteCategoryRules(
    buildCategoryEstimate(input),
    input,
    routeContext
  );
  const destinationQuality = buildLocalDestinationQuality(input);
  const safetyMultiplier = route.intraEurope && input.durationDays <= 3 ? 1.04 : 1.08;
  const recommendedBudget = Math.ceil(
    (Object.values(estimates).reduce((sum, value) => sum + value, 0) *
      safetyMultiplier) /
      50
  ) * 50;
  const categories = scaleToTotal(estimates, recommendedBudget).map((item) => ({
    ...item,
    reason: "",
  }));

  const dailyPerPerson =
    input.durationDays > 0 && input.travelers > 0
      ? input.totalBudget / input.durationDays / input.travelers
      : input.totalBudget;

  const fit =
    input.totalBudget < recommendedBudget * 0.78 || dailyPerPerson < 40
      ? "unrealistic"
      : input.totalBudget < recommendedBudget * 0.95 || dailyPerPerson < 70
        ? "tight"
        : "fits";

  const warning = lowBudgetWarning(input, recommendedBudget);

  return {
    source: "fallback",
    fit,
    summary:
      isSpanish
        ? `Tripilot propone un presupuesto realista de ${recommendedBudget} ${input.currency || "EUR"} para ${input.durationDays} dia(s), ${input.travelers} viajero(s) y destino ${input.destination || "seleccionado"}. Tu objetivo queda ${localizedFit(fit, input.locale)}.`
        : `Tripilot suggests a realistic budget of ${recommendedBudget} ${input.currency || "EUR"} for ${input.durationDays} day(s), ${input.travelers} traveler(s), and destination ${input.destination || "selected"}. Your target is ${fit}.`,
    recommendedBudget,
    budgetGap: Math.max(0, Math.round(recommendedBudget - input.totalBudget)),
    targetBudget: input.totalBudget,
    routeContext,
    destinationQuality,
    categories,
    warnings: warning ? [warning] : [],
  };
}

function buildInvalidDestinationResponse(
  input: BudgetSetupInput,
  routeContext = buildLocalRouteContext(input),
  destinationQuality = buildLocalDestinationQuality(input)
): BudgetSetupResponse {
  const warning =
    input.locale === "es"
      ? "No parece un destino real o suficientemente concreto. Elige una ciudad, pais o destino de las sugerencias antes de generar el presupuesto."
      : "This does not look like a real or specific enough destination. Choose a city, country, or suggested destination before generating the budget.";

  return {
    source: "fallback",
    fit: "unrealistic",
    summary: warning,
    recommendedBudget: 0,
    budgetGap: 0,
    targetBudget: input.totalBudget,
    routeContext,
    destinationQuality,
    categories: [],
    warnings: [warning],
    errorCode: "invalid_destination",
  };
}

function cacheKey(userId: number | string, input: BudgetSetupInput) {
  return JSON.stringify({
    version: BUDGET_SETUP_VERSION,
    userId,
    origin: input.origin || "",
    destination: input.destination || "",
    totalBudget: Math.round(input.totalBudget),
    currency: input.currency || "EUR",
    locale: input.locale || "en",
    travelers: input.travelers,
    durationDays: input.durationDays,
    hasDestinationCoordinates: Boolean(input.hasDestinationCoordinates),
    travelStyle: input.travelStyle || "balanced",
    comfortLevel: input.comfortLevel || "standard",
  });
}

function getCachedBudget(key: string) {
  const cached = setupCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt < Date.now()) {
    setupCache.delete(key);
    return null;
  }
  return cached.value;
}

function setCachedBudget(key: string, value: BudgetSetupResponse) {
  setupCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function extractOutputText(data: any) {
  if (typeof data?.output_text === "string") return data.output_text;

  for (const output of data?.output || []) {
    for (const content of output?.content || []) {
      if (typeof content?.text === "string") return content.text;
    }
  }

  return "";
}

function normalizeRouteContext(
  data: any,
  fallback: RouteContextSuggestion
): RouteContextSuggestion {
  const relations: RouteRelation[] = [
    "domestic",
    "same_region",
    "short_haul",
    "long_haul",
    "unknown",
  ];
  const originRegion = normalizeAiRegion(data?.originRegion, fallback.originRegion);
  const destinationRegion = normalizeAiRegion(
    data?.destinationRegion,
    fallback.destinationRegion
  );
  const sameAiRegion =
    originRegion.trim().length > 0 &&
    destinationRegion.trim().length > 0 &&
    originRegion.trim().toLowerCase() === destinationRegion.trim().toLowerCase();
  const parsedRelation = relations.includes(data?.relation)
    ? (data.relation as RouteRelation)
    : fallback.relation;
  const relationCandidate =
    parsedRelation === "unknown" && fallback.relation !== "unknown"
      ? fallback.relation
      : parsedRelation;
  const relation =
    sameAiRegion && relationCandidate === "long_haul"
      ? "same_region"
      : relationCandidate;
  const isDomestic = relation === "domestic";
  const hasAiEconomicArea = typeof data?.sameEconomicArea === "boolean";
  const sameEconomicArea = fallback.sameEconomicArea || isDomestic
    ? true
    : sameAiRegion
      ? true
    : hasAiEconomicArea
      ? Boolean(data.sameEconomicArea)
      : fallback.sameEconomicArea;
  const relationWithGuardrail =
    fallback.sameEconomicArea && relation === "long_haul"
      ? fallback.relation === "domestic"
        ? "domestic"
        : "same_region"
      : relation;
  const isSharedTravelArea =
    isDomestic || sameEconomicArea || relationWithGuardrail === "same_region";

  return {
    relation: relationWithGuardrail,
    originRegion,
    destinationRegion,
    sameEconomicArea,
    requiresSim:
      isSharedTravelArea
        ? false
        : typeof data?.requiresSim === "boolean"
          ? data.requiresSim
          : fallback.requiresSim,
    requiresDocumentationBudget:
      isSharedTravelArea
        ? false
        : typeof data?.requiresDocumentationBudget === "boolean"
          ? data.requiresDocumentationBudget
          : fallback.requiresDocumentationBudget,
    requiresHealthBudget:
      isSharedTravelArea
        ? false
        : typeof data?.requiresHealthBudget === "boolean"
          ? data.requiresHealthBudget
          : fallback.requiresHealthBudget,
    note:
      typeof data?.note === "string" && data.note.trim()
        ? data.note.trim().slice(0, 220)
        : fallback.note,
  };
}

function normalizeAiRegion(value: unknown, fallback: string) {
  if (typeof value !== "string" || !value.trim()) return fallback;

  const region = value.trim().slice(0, 80);
  if (region.toLowerCase() === "unknown" && fallback !== "unknown") {
    return fallback;
  }

  return region;
}

function normalizeDestinationQuality(
  data: any,
  fallback: DestinationQuality
): DestinationQuality {
  const confidence = Math.max(
    0,
    Math.min(1, asNumber(data?.confidence, fallback.confidence))
  );

  return {
    isPlausibleDestination:
      typeof data?.isPlausibleDestination === "boolean"
        ? data.isPlausibleDestination
        : fallback.isPlausibleDestination,
    confidence,
    note:
      typeof data?.note === "string" && data.note.trim()
        ? data.note.trim().slice(0, 220)
        : fallback.note,
  };
}

function normalizeSuggestions(
  data: any,
  fallback: BudgetSetupResponse,
  input: BudgetSetupInput
) {
  const rawCategories = Array.isArray(data?.categories) ? data.categories : [];
  const rawRecommendedBudget = Math.round(
    asNumber(data?.recommendedBudget, fallback.recommendedBudget)
  );
  const routeContext = normalizeRouteContext(data?.routeContext, fallback.routeContext);
  const destinationQuality = normalizeDestinationQuality(
    data?.destinationQuality,
    fallback.destinationQuality
  );
  const invalidDestination =
    !destinationQuality.isPlausibleDestination ||
    destinationQuality.confidence < 0.35;

  if (invalidDestination) {
    const warning =
      input.locale === "es"
        ? "No parece un destino real o suficientemente concreto. Elige una ciudad, pais o destino de las sugerencias antes de generar el presupuesto."
        : "This does not look like a real or specific enough destination. Choose a city, country, or suggested destination before generating the budget.";

    return {
      source: "ai",
      fit: "unrealistic",
      summary: warning,
      recommendedBudget: 0,
      budgetGap: 0,
      targetBudget: input.totalBudget,
      routeContext,
      destinationQuality,
      categories: [],
      warnings: [warning, destinationQuality.note].filter(Boolean),
      errorCode: "invalid_destination",
    } satisfies BudgetSetupResponse;
  }

  const shouldGuardAgainstInflation =
    input.durationDays <= 3 &&
    (routeContext.sameEconomicArea ||
      ["domestic", "same_region", "short_haul"].includes(routeContext.relation));
  let recommendedBudget =
    shouldGuardAgainstInflation && rawRecommendedBudget > fallback.recommendedBudget
      ? Math.round(
          Math.min(
            rawRecommendedBudget,
            fallback.recommendedBudget * (input.durationDays <= 2 ? 1.02 : 1.06)
          )
        )
      : rawRecommendedBudget;
  const rawSuggestions: BudgetSuggestion[] = rawCategories
    .map((item: any) => ({
      category: item.category,
      amount: Math.max(0, Math.round(asNumber(item.amount))),
      reason:
        typeof item.reason === "string" && item.reason.trim()
          ? item.reason.trim()
          : "Suggested by Tripilot AI.",
    }))
    .filter(
      (item: BudgetSuggestion) =>
        CANONICAL_CATEGORIES.includes(item.category) && item.amount > 0
    );
  const rawEstimateRecord = CANONICAL_CATEGORIES.reduce(
    (acc, category) => ({
      ...acc,
      [category]:
        rawSuggestions.find(
          (item: BudgetSuggestion) => item.category === category
        )?.amount ?? 0,
    }),
    {} as Record<CanonicalCategory, number>
  );
  const enforcedEstimates = enforceRouteCategoryRules(
    rawEstimateRecord,
    input,
    routeContext
  );
  const enforcedTotal = Object.values(enforcedEstimates).reduce(
    (sum, value) => sum + value,
    0
  );
  const rawAdminCosts =
    rawEstimateRecord.Health +
    rawEstimateRecord.Documentation +
    rawEstimateRecord["Technology/SIM"];
  const enforcedAdminCosts =
    enforcedEstimates.Health +
    enforcedEstimates.Documentation +
    enforcedEstimates["Technology/SIM"];
  const adminCostsRemoved = rawAdminCosts > enforcedAdminCosts;

  if (rawSuggestions.length > 0 && adminCostsRemoved) {
    if (enforcedTotal > 0) {
      const adjustedBudget = Math.ceil((enforcedTotal * 1.06) / 50) * 50;
      recommendedBudget = Math.min(recommendedBudget, adjustedBudget);
    }
  }

  if (rawSuggestions.length > 0 && enforcedTotal > 0) {
    recommendedBudget = Math.max(
      recommendedBudget,
      getMinimumRecommendedBudget(enforcedEstimates, routeContext)
    );
  }

  const categories =
    rawSuggestions.length > 0
      ? scaleToTotal(
          enforcedEstimates,
          recommendedBudget
        ).map((item) => ({
          ...item,
          reason:
            rawSuggestions.find(
              (suggestion: BudgetSuggestion) => suggestion.category === item.category
            )
              ?.reason || "Suggested by Tripilot AI.",
        }))
      : fallback.categories;
  const budgetGap = Math.max(0, Math.round(recommendedBudget - input.totalBudget));
  const warnings = Array.isArray(data?.warnings)
    ? data.warnings.filter((warning: unknown) => typeof warning === "string")
    : fallback.warnings;
  const lowWarning = lowBudgetWarning(
    { ...input, totalBudget: input.totalBudget },
    recommendedBudget
  );
  const aiSummary =
    typeof data?.summary === "string" && data.summary.trim()
      ? data.summary.trim()
      : fallback.summary;
  const summary =
    recommendedBudget !== rawRecommendedBudget
      ? input.locale === "es"
        ? `Tripilot ha ajustado la propuesta a ${recommendedBudget} ${input.currency || "EUR"} usando origen, destino, dias y viajeros, sin mantener partidas que la ruta no necesita.`
        : `Tripilot adjusted the proposal to ${recommendedBudget} ${input.currency || "EUR"} using origin, destination, days, and travelers, without keeping categories the route does not need.`
      : aiSummary;
  const routeWarning =
    adminCostsRemoved && input.locale === "es"
      ? "No se incluyen SIM, documentacion o salud cuando la ruta se clasifica como misma zona de viaje, salvo que lo anadas manualmente."
      : adminCostsRemoved
        ? "SIM, documentation, or health are not included when the route is classified as the same travel area unless you add them manually."
        : "";

  return {
    source: "ai",
    fit: ["fits", "tight", "unrealistic"].includes(data?.fit)
      ? data.fit
      : fallback.fit,
    summary,
    recommendedBudget,
    budgetGap,
    targetBudget: input.totalBudget,
    routeContext,
    destinationQuality,
    categories: categories.length > 0 ? categories : fallback.categories,
    warnings:
      [
        ...warnings,
        ...(routeWarning && !warnings.includes(routeWarning)
          ? [routeWarning]
          : []),
        ...(budgetGap > 0 && lowWarning && !warnings.includes(lowWarning)
          ? [lowWarning]
          : []),
      ],
  } satisfies BudgetSetupResponse;
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const userId = Number(session.user.id);
  const tripId = Number(body.tripId) || undefined;
  const totalBudget = asNumber(body.totalBudget);
  const travelers = Math.max(1, Math.round(asNumber(body.travelers, 1)));
  const durationDays = Math.max(1, Math.round(asNumber(body.durationDays, 1)));
  const destination =
    typeof body.destination === "string" ? body.destination.trim() : "";
  const origin = typeof body.origin === "string" ? body.origin.trim() : "";
  const currency = typeof body.currency === "string" ? body.currency : "EUR";
  const locale = body.locale === "es" ? "es" : "en";
  const travelStyle =
    typeof body.travelStyle === "string" ? body.travelStyle : "balanced";
  const comfortLevel =
    typeof body.comfortLevel === "string" ? body.comfortLevel : "standard";
  const hasDestinationCoordinates = Boolean(body.hasDestinationCoordinates);

  if (totalBudget <= 0) {
    return NextResponse.json(
      { error: "totalBudget must be greater than 0" },
      { status: 400 }
    );
  }

  const input: BudgetSetupInput = {
    totalBudget,
    travelers,
    durationDays,
    destination,
    origin,
    currency,
    locale,
    travelStyle,
    comfortLevel,
    hasDestinationCoordinates,
  };

  const fallback = buildFallbackBudget(input);
  const travelRequirementHint = buildTravelRequirementHint(
    input,
    fallback.routeContext
  );
  if (
    !fallback.destinationQuality.isPlausibleDestination &&
    fallback.destinationQuality.confidence < 0.35
  ) {
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "fallback",
      userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "invalid_destination",
      metadata: {
        origin,
        destination,
        targetBudget: totalBudget,
        routeContext: fallback.routeContext,
        destinationQuality: fallback.destinationQuality,
      },
    });
    return NextResponse.json(buildInvalidDestinationResponse(input));
  }

  const key = cacheKey(session.user.id, input);
  const cached = getCachedBudget(key);

  if (cached) {
    console.info("Tripilot AI budget setup cache hit", {
      userId,
      model: MODEL,
      destination,
    });
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "cache",
      userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "cache_hit",
      metadata: {
        origin,
        destination,
        fit: cached.fit,
        recommendedBudget: cached.recommendedBudget,
      },
    });
    return NextResponse.json(cached);
  }

  const apiKey = getOpenAIKey();

  if (!apiKey) {
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "fallback",
      userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "missing_api_key",
      metadata: { origin, destination, targetBudget: totalBudget },
    });
    return NextResponse.json(fallback);
  }

  const limit = await rateLimit({
    key: `ai:budget-setup:${userId}`,
    limit: RATE_LIMIT_MAX_CALLS,
    windowSeconds: RATE_LIMIT_WINDOW_MS / 1000,
  });

  if (!limit.allowed) {
    const limited = {
      ...fallback,
      warnings: [
        ...fallback.warnings,
        locale === "es"
          ? "Hemos usado una propuesta local para evitar demasiadas llamadas seguidas a la API."
        : "We used a local proposal to avoid too many consecutive API calls.",
      ],
    } satisfies BudgetSetupResponse;
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "fallback",
      userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "rate_limited",
      metadata: {
        origin,
        destination,
        targetBudget: totalBudget,
        rateLimitSource: limit.source,
      },
    });
    return NextResponse.json(limited);
  }

  const schema = {
    type: "object",
    additionalProperties: false,
    required: [
      "fit",
      "summary",
      "recommendedBudget",
      "budgetGap",
      "targetBudget",
      "categories",
      "warnings",
      "routeContext",
      "destinationQuality",
    ],
    properties: {
      fit: { type: "string", enum: ["fits", "tight", "unrealistic"] },
      summary: { type: "string" },
      recommendedBudget: { type: "number", minimum: 0 },
      budgetGap: { type: "number", minimum: 0 },
      targetBudget: { type: "number", minimum: 0 },
      categories: {
        type: "array",
        minItems: 0,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["category", "amount", "reason"],
          properties: {
            category: {
              type: "string",
              enum: CANONICAL_CATEGORIES,
            },
            amount: { type: "number", minimum: 0 },
            reason: { type: "string" },
          },
        },
      },
      warnings: {
        type: "array",
        items: { type: "string" },
      },
      routeContext: {
        type: "object",
        additionalProperties: false,
        required: [
          "relation",
          "originRegion",
          "destinationRegion",
          "sameEconomicArea",
          "requiresSim",
          "requiresDocumentationBudget",
          "requiresHealthBudget",
          "note",
        ],
        properties: {
          relation: {
            type: "string",
            enum: [
              "domestic",
              "same_region",
              "short_haul",
              "long_haul",
              "unknown",
            ],
          },
          originRegion: { type: "string" },
          destinationRegion: { type: "string" },
          sameEconomicArea: { type: "boolean" },
          requiresSim: { type: "boolean" },
          requiresDocumentationBudget: { type: "boolean" },
          requiresHealthBudget: { type: "boolean" },
          note: { type: "string" },
        },
      },
      destinationQuality: {
        type: "object",
        additionalProperties: false,
        required: ["isPlausibleDestination", "confidence", "note"],
        properties: {
          isPlausibleDestination: { type: "boolean" },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          note: { type: "string" },
        },
      },
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        input: [
          {
            role: "system",
            content:
              "You are Tripilot AI. Create a practical whole-trip budget setup. Use only canonical categories. First validate destinationQuality from BOTH origin and destination. If destination is a greeting, placeholder, random word, test value, or not a real/specific enough travel destination, set destinationQuality.isPlausibleDestination=false, confidence below 0.35, recommendedBudget=0, categories=[], fit=unrealistic, and explain that the user must choose a real destination. Do not invent a budget for invalid destinations. If destination is plausible, infer routeContext from BOTH origin and destination: decide whether the trip is domestic, same_region, short_haul, long_haul, or unknown, infer originRegion and destinationRegion, decide whether they share a practical travel/economic area, and decide if SIM, documentation, or health budget is actually needed. The provided routeHint and travelRequirementHint are guardrails from Tripilot. Documentation means paid visa, ETA, permit, passport-related fee, or required admin cost; it does not mean carrying an existing passport or ID. Health means paid travel insurance, vaccines, or medical prep that is required or clearly recommended; do not add it by default. Technology/SIM means paid roaming/SIM/eSIM; do not add it when roaming is normally covered or the trip is too short to justify it. If travelRequirementHint.samePracticalTravelArea is true, you must set sameEconomicArea=true, requiresSim=false, requiresDocumentationBudget=false, requiresHealthBudget=false, and set those category amounts to 0 unless the user explicitly provides a concrete special need. For short same-region trips of 1-3 days, do not add intercity transport unless the itinerary requires it, and keep the recommendation lean: low-cost/standard flights, nights = days - 1, modest meals, modest activities, and a small safety margin. If nationality/passport is unknown, use origin only as a weak proxy; when uncertain, prefer 0 EUR plus a warning over inflating visa/health/SIM budgets. The user's totalBudget is their target, not the amount you must force. Propose a realistic recommendedBudget for a normal traveler, not a luxury or worst-case budget, and make category amounts sum close to recommendedBudget. If the target is too low, clearly warn that it is tight or unrealistic and provide budgetGap. Respond in the requested locale.",
          },
          {
            role: "user",
            content: JSON.stringify({
              ...input,
              routeHint: fallback.routeContext,
              travelRequirementHint,
              destinationQualityHint: fallback.destinationQuality,
              pricingInstruction:
                "Base Documentation only on likely paid visa/ETA/admin requirements, Health only on likely required/recommended medical prep, and SIM only on likely paid connectivity needs. Do not use these as generic padding categories. For long-haul routes, do not use short-haul or European fares; round-trip flight budget must be realistic for the origin-destination distance.",
            }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "tripilot_budget_setup",
            strict: true,
            schema,
          },
        },
        store: false,
        max_output_tokens: 1200,
      }),
    });
  } catch (error) {
    console.error("OpenAI budget setup request failed:", error);
    await captureAppError(error, {
      source: "ai",
      userId,
      tripId,
      path: "/api/ai/budget-setup",
      metadata: { origin, destination, targetBudget: totalBudget },
    });
    const timedOut = {
      ...fallback,
      warnings: [
        ...fallback.warnings,
        locale === "es"
          ? "Tripilot ha usado una propuesta local porque la respuesta de IA no llego a tiempo."
          : "Tripilot used a local proposal because the AI response did not arrive in time.",
      ],
    } satisfies BudgetSetupResponse;
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "fallback",
      userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: error instanceof DOMException && error.name === "AbortError"
        ? "timeout"
        : "request_failed",
      errorMessage: error instanceof Error ? error.message : String(error),
      metadata: { origin, destination, targetBudget: totalBudget },
    });
    return NextResponse.json(timedOut);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    console.error("OpenAI budget setup error:", details);
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "fallback",
      userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: `openai_${response.status}`,
      errorMessage: details,
      metadata: { origin, destination, targetBudget: totalBudget },
    });
    return NextResponse.json(fallback, { status: 200 });
  }

  const data = await response.json();
  const outputText = extractOutputText(data);

  try {
    const normalized = normalizeSuggestions(JSON.parse(outputText), fallback, input);
    console.info("Tripilot AI budget setup usage", {
      userId,
      model: MODEL,
      usage: data.usage,
      fit: normalized.fit,
      source: normalized.source,
    });
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: normalized.source,
      userId,
      tripId,
      usage: data.usage,
      durationMs: Date.now() - startedAt,
      status: normalized.errorCode || "ok",
      metadata: {
        origin,
        destination,
        targetBudget: totalBudget,
        fit: normalized.fit,
        recommendedBudget: normalized.recommendedBudget,
        budgetGap: normalized.budgetGap,
        routeContext: normalized.routeContext,
        destinationQuality: normalized.destinationQuality,
      },
    });
    setCachedBudget(key, normalized);
    return NextResponse.json(normalized);
  } catch (error) {
    console.error("OpenAI budget setup parse error:", error);
    await captureAppError(error, {
      source: "ai",
      userId,
      tripId,
      path: "/api/ai/budget-setup",
      metadata: { origin, destination, targetBudget: totalBudget },
    });
    await logAiUsage({
      endpoint: "budget-setup",
      model: MODEL,
      source: "fallback",
      userId,
      tripId,
      usage: data.usage,
      durationMs: Date.now() - startedAt,
      status: "parse_error",
      errorMessage: error instanceof Error ? error.message : String(error),
      metadata: { origin, destination, targetBudget: totalBudget },
    });
    return NextResponse.json(fallback);
  }
}
