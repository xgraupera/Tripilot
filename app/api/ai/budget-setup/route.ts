export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

const MODEL = process.env.OPENAI_BUDGET_MODEL || "gpt-5-mini";
const AI_TIMEOUT_MS = 40_000;
const CACHE_TTL_MS = 30 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_CALLS = 8;
const BUDGET_SETUP_VERSION = 7;

const globalForAi = globalThis as unknown as {
  tripilotBudgetSetupCache?: Map<string, { expiresAt: number; value: BudgetSetupResponse }>;
  tripilotBudgetSetupRate?: Map<string, number[]>;
};

const setupCache =
  globalForAi.tripilotBudgetSetupCache ??
  (globalForAi.tripilotBudgetSetupCache = new Map());
const setupRate =
  globalForAi.tripilotBudgetSetupRate ??
  (globalForAi.tripilotBudgetSetupRate = new Map());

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

type BudgetSetupResponse = {
  source: "ai" | "fallback";
  fit: "fits" | "tight" | "unrealistic";
  summary: string;
  recommendedBudget: number;
  budgetGap: number;
  targetBudget: number;
  routeContext: RouteContextSuggestion;
  categories: BudgetSuggestion[];
  warnings: string[];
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

function detectZone(value = "") {
  const normalized = value.toLowerCase();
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
  const source = origin.toLowerCase();
  const target = destination.toLowerCase();
  const countrySignals = [
    ["spain", "espana"],
    ["italy", "italia"],
    ["france", "francia"],
    ["united kingdom", "reino unido", "england", "inglaterra", "uk"],
    ["ireland", "irlanda"],
    ["austria"],
    ["czech", "chequia"],
    ["portugal"],
    ["germany", "alemania"],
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
        ? "Clasificacion local usada solo como respaldo si la IA no responde."
        : "Local classification used only as fallback if AI does not respond.",
  };
}

function enforceRouteCategoryRules(
  estimates: Record<CanonicalCategory, number>,
  input: BudgetSetupInput,
  routeContext: RouteContextSuggestion = buildLocalRouteContext(input)
) {
  const next = { ...estimates };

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
    next.Flights = Math.min(next.Flights, 90 * Math.max(1, input.travelers));
  }

  return next;
}

function getDestinationProfile(destination = "") {
  const value = destination.toLowerCase();
  const premium =
    value.includes("tokyo") ||
    value.includes("new york") ||
    value.includes("london") ||
    value.includes("paris") ||
    value.includes("singapore");
  const longHaul =
    premium ||
    value.includes("bangkok") ||
    value.includes("mexico") ||
    value.includes("japan") ||
    value.includes("asia") ||
    value.includes("america");
  const budget =
    value.includes("bangkok") ||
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

  return `The target budget looks low for ${input.travelers} traveler(s) and ${input.durationDays} day(s). Tripilot estimates a more realistic minimum near ${recommendedBudget} ${input.currency || "EUR"}; you are about ${gap} ${input.currency || "EUR"} short. We split the available budget while prioritizing unavoidable costs.`;
}

function buildFallbackBudget(input: BudgetSetupInput): BudgetSetupResponse {
  const isSpanish = input.locale === "es";
  const estimates = buildCategoryEstimate(input);
  const route = getRouteContext(input);
  const routeContext = buildLocalRouteContext(input);
  const safetyMultiplier = route.intraEurope && input.durationDays <= 3 ? 1.04 : 1.08;
  const recommendedBudget = Math.ceil(
    (Object.values(estimates).reduce((sum, value) => sum + value, 0) *
      safetyMultiplier) /
      50
  ) * 50;
  const categories = scaleToTotal(estimates, recommendedBudget).map((item) => ({
    ...item,
    reason: isSpanish
      ? "Estimacion ajustada a los dias, viajeros y destino del viaje."
      : "Estimate adjusted to the trip days, travelers, and destination.",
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
    categories,
    warnings: warning ? [warning] : [],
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

function isRateLimited(userId: number | string) {
  const key = String(userId);
  const now = Date.now();
  const recent = (setupRate.get(key) || []).filter(
    (timestamp: number) => now - timestamp < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX_CALLS) {
    setupRate.set(key, recent);
    return true;
  }
  recent.push(now);
  setupRate.set(key, recent);
  return false;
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
  const originRegion =
    typeof data?.originRegion === "string" && data.originRegion.trim()
      ? data.originRegion.trim().slice(0, 80)
      : fallback.originRegion;
  const destinationRegion =
    typeof data?.destinationRegion === "string" &&
    data.destinationRegion.trim()
      ? data.destinationRegion.trim().slice(0, 80)
      : fallback.destinationRegion;
  const sameAiRegion =
    originRegion.trim().length > 0 &&
    destinationRegion.trim().length > 0 &&
    originRegion.trim().toLowerCase() === destinationRegion.trim().toLowerCase();
  const parsedRelation = relations.includes(data?.relation)
    ? (data.relation as RouteRelation)
    : fallback.relation;
  const relation =
    sameAiRegion && parsedRelation === "long_haul"
      ? "same_region"
      : parsedRelation;
  const isDomestic = relation === "domestic";
  const hasAiEconomicArea = typeof data?.sameEconomicArea === "boolean";
  const sameEconomicArea = isDomestic
    ? true
    : sameAiRegion
      ? true
    : hasAiEconomicArea
      ? Boolean(data.sameEconomicArea)
      : fallback.sameEconomicArea;
  const isSharedTravelArea =
    isDomestic || sameEconomicArea || relation === "same_region";

  return {
    relation,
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
    const enforcedTotal = Object.values(enforcedEstimates).reduce(
      (sum, value) => sum + value,
      0
    );
    if (enforcedTotal > 0) {
      const adjustedBudget = Math.ceil((enforcedTotal * 1.06) / 50) * 50;
      recommendedBudget = Math.min(recommendedBudget, adjustedBudget);
    }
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
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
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
  };

  const fallback = buildFallbackBudget(input);
  const key = cacheKey(session.user.id, input);
  const cached = getCachedBudget(key);

  if (cached) {
    console.info("Tripilot AI budget setup cache hit", {
      userId: session.user.id,
      model: MODEL,
      destination,
    });
    return NextResponse.json(cached);
  }

  const apiKey = getOpenAIKey();

  if (!apiKey) {
    return NextResponse.json(fallback);
  }

  if (isRateLimited(session.user.id)) {
    const limited = {
      ...fallback,
      warnings: [
        ...fallback.warnings,
        locale === "es"
          ? "Hemos usado una propuesta local para evitar demasiadas llamadas seguidas a la API."
          : "We used a local proposal to avoid too many consecutive API calls.",
      ],
    } satisfies BudgetSetupResponse;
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
    ],
    properties: {
      fit: { type: "string", enum: ["fits", "tight", "unrealistic"] },
      summary: { type: "string" },
      recommendedBudget: { type: "number", minimum: 0 },
      budgetGap: { type: "number", minimum: 0 },
      targetBudget: { type: "number", minimum: 0 },
      categories: {
        type: "array",
        minItems: 1,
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
              "You are Tripilot AI. Create a practical whole-trip budget setup. Use only canonical categories. First infer routeContext from BOTH origin and destination: decide whether the trip is domestic, same_region, short_haul, long_haul, or unknown, infer originRegion and destinationRegion, decide whether they share a practical travel/economic area, and decide if SIM, documentation, or health budget is actually needed. This routeContext is the source of truth for those categories. If the trip is within the same practical European/EU/Schengen-style travel area, set relation to same_region, sameEconomicArea to true, and normally set requiresSim, requiresDocumentationBudget, and requiresHealthBudget to false unless you can explain a concrete exception. Use trip duration, travelers, target budget, travel style, and comfort level. The user's totalBudget is their target, not the amount you must force. Propose a realistic recommendedBudget for a normal traveler, not a luxury or worst-case budget, and make category amounts sum close to recommendedBudget. For short same-region trips of 1-3 days, do not pad the estimate: assume low-cost or standard flights, nights = days - 1, modest activities, no intercity transport unless needed, and a small safety margin. If the target is too low, clearly warn that it is tight or unrealistic and provide budgetGap. Respond in the requested locale.",
          },
          {
            role: "user",
            content: JSON.stringify(input),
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
    const timedOut = {
      ...fallback,
      warnings: [
        ...fallback.warnings,
        locale === "es"
          ? "Tripilot ha usado una propuesta local porque la respuesta de IA no llego a tiempo."
          : "Tripilot used a local proposal because the AI response did not arrive in time.",
      ],
    } satisfies BudgetSetupResponse;
    return NextResponse.json(timedOut);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    console.error("OpenAI budget setup error:", details);
    return NextResponse.json(fallback, { status: 200 });
  }

  const data = await response.json();
  const outputText = extractOutputText(data);

  try {
    const normalized = normalizeSuggestions(JSON.parse(outputText), fallback, input);
    console.info("Tripilot AI budget setup usage", {
      userId: session.user.id,
      model: MODEL,
      usage: data.usage,
      fit: normalized.fit,
      source: normalized.source,
    });
    setCachedBudget(key, normalized);
    return NextResponse.json(normalized);
  } catch (error) {
    console.error("OpenAI budget setup parse error:", error);
    return NextResponse.json(fallback);
  }
}
