import { captureAppError } from "@/lib/errorTracking";
import { logAiUsage } from "@/lib/aiUsage";

const MODEL = process.env.OPENAI_BUDGET_MODEL || "gpt-5-mini";
const AI_TIMEOUT_MS = 25_000;

export type InitialTripPlanInput = {
  tripId?: number;
  userId?: number;
  locale: "es" | "en";
  origin: string;
  destination: string;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  travelers: number;
};

export type InitialTripPlan = {
  source: "ai" | "fallback";
  itinerary: Array<{
    day: number;
    date: Date;
    city: string;
    activity: string;
    notes: string;
  }>;
  checklist: Array<{
    category: string;
    task: string;
    notes: string;
  }>;
};

type RawInitialTripPlan = {
  itinerary?: Array<{
    day?: number;
    city?: string;
    activity?: string;
    notes?: string;
  }>;
  checklist?: Array<{
    category?: string;
    task?: string;
    notes?: string;
  }>;
};

const CHECKLIST_CATEGORIES = [
  "Flights",
  "Accommodation",
  "Reservations",
  "Documentation",
  "Health",
  "Technology/SIM",
  "Activities",
  "Others",
] as const;

function getOpenAIKey() {
  return (
    process.env.OPENAI_API_KEY ||
    process.env.OPENAI_KEY ||
    process.env.OPENAI_SECRET_KEY ||
    ""
  );
}

function dateForDay(startDate: Date, day: number) {
  return new Date(startDate.getTime() + (day - 1) * 86_400_000);
}

function formatIsoDate(date: Date) {
  return date.toISOString().split("T")[0];
}

function getSeason(date: Date, locale: "es" | "en") {
  const month = date.getMonth() + 1;
  const northern =
    month >= 3 && month <= 5
      ? "spring"
      : month >= 6 && month <= 8
        ? "summer"
        : month >= 9 && month <= 11
          ? "autumn"
          : "winter";

  if (locale === "en") return northern;
  if (northern === "spring") return "primavera";
  if (northern === "summer") return "verano";
  if (northern === "autumn") return "otono";
  return "invierno";
}

function cleanText(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 220)
    : fallback;
}

type NearbyCluster = {
  city?: string;
  activityEs: string;
  activityEn: string;
  nearbyEs: string[];
  nearbyEn: string[];
};

function normalizePlaceText(value = "") {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getNearbyClusters(destination: string): NearbyCluster[] {
  const value = normalizePlaceText(destination);
  const isBangkok =
    value.includes("bangkok") ||
    value.includes("tailandia") ||
    value.includes("thailand") ||
    value.includes("\u0e01\u0e23\u0e38\u0e07\u0e40\u0e17\u0e1e") ||
    value.includes("\u0e44\u0e17\u0e22");

  if (isBangkok) {
    return [
      {
        city: "Bangkok",
        activityEs: "Rattanakosin: Gran Palacio y Wat Pho",
        activityEn: "Rattanakosin: Grand Palace and Wat Pho",
        nearbyEs: ["Wat Arun", "Tha Maharaj", "Pak Khlong Talat"],
        nearbyEn: ["Wat Arun", "Tha Maharaj", "Pak Khlong Talat"],
      },
      {
        city: "Bangkok",
        activityEs: "Siam y Jim Thompson House",
        activityEn: "Siam and Jim Thompson House",
        nearbyEs: ["MBK", "Bangkok Art and Culture Centre", "Lumphini Park"],
        nearbyEn: ["MBK", "Bangkok Art and Culture Centre", "Lumphini Park"],
      },
      {
        city: "Bangkok",
        activityEs: "Chinatown y ruta de comida en Yaowarat",
        activityEn: "Chinatown and Yaowarat food route",
        nearbyEs: ["Wat Traimit", "Talat Noi", "River City"],
        nearbyEn: ["Wat Traimit", "Talat Noi", "River City"],
      },
      {
        city: "Bangkok",
        activityEs: "Chatuchak y Ari",
        activityEn: "Chatuchak and Ari",
        nearbyEs: ["Or Tor Kor Market", "Queen Sirikit Park", "Ari cafes"],
        nearbyEn: ["Or Tor Kor Market", "Queen Sirikit Park", "Ari cafes"],
      },
      {
        city: "Ayutthaya",
        activityEs: "Excursion a Ayutthaya",
        activityEn: "Ayutthaya day trip",
        nearbyEs: ["Wat Mahathat", "Wat Phra Si Sanphet", "Chao Sam Phraya Museum"],
        nearbyEn: ["Wat Mahathat", "Wat Phra Si Sanphet", "Chao Sam Phraya Museum"],
      },
    ];
  }

  if (value.includes("tokyo") || value.includes("tokio") || value.includes("japan") || value.includes("japon")) {
    return [
      {
        city: "Tokyo",
        activityEs: "Asakusa y Senso-ji",
        activityEn: "Asakusa and Senso-ji",
        nearbyEs: ["Nakamise-dori", "Sumida River", "Tokyo Skytree"],
        nearbyEn: ["Nakamise-dori", "Sumida River", "Tokyo Skytree"],
      },
      {
        city: "Tokyo",
        activityEs: "Shibuya y Harajuku",
        activityEn: "Shibuya and Harajuku",
        nearbyEs: ["Meiji Shrine", "Yoyogi Park", "Omotesando"],
        nearbyEn: ["Meiji Shrine", "Yoyogi Park", "Omotesando"],
      },
      {
        city: "Tokyo",
        activityEs: "Ueno y Yanaka",
        activityEn: "Ueno and Yanaka",
        nearbyEs: ["Ueno Park", "Tokyo National Museum", "Yanaka Ginza"],
        nearbyEn: ["Ueno Park", "Tokyo National Museum", "Yanaka Ginza"],
      },
    ];
  }

  if (value.includes("lisbon") || value.includes("lisboa")) {
    return [
      {
        city: "Lisbon",
        activityEs: "Alfama y Castelo de Sao Jorge",
        activityEn: "Alfama and Castelo de Sao Jorge",
        nearbyEs: ["Miradouro de Santa Luzia", "Se de Lisboa", "Portas do Sol"],
        nearbyEn: ["Miradouro de Santa Luzia", "Lisbon Cathedral", "Portas do Sol"],
      },
      {
        city: "Lisbon",
        activityEs: "Belem monumental",
        activityEn: "Monumental Belem",
        nearbyEs: ["Mosteiro dos Jeronimos", "Torre de Belem", "MAAT"],
        nearbyEn: ["Jeronimos Monastery", "Belem Tower", "MAAT"],
      },
      {
        city: "Lisbon",
        activityEs: "Baixa, Chiado y Barrio Alto",
        activityEn: "Baixa, Chiado, and Bairro Alto",
        nearbyEs: ["Elevador de Santa Justa", "Carmo", "Miradouro de Sao Pedro"],
        nearbyEn: ["Santa Justa Lift", "Carmo", "Sao Pedro viewpoint"],
      },
    ];
  }

  if (value.includes("mexico city") || value.includes("ciudad de mexico") || value.includes("cdmx")) {
    return [
      {
        city: "Mexico City",
        activityEs: "Centro Historico y Zocalo",
        activityEn: "Historic Center and Zocalo",
        nearbyEs: ["Templo Mayor", "Palacio de Bellas Artes", "Alameda Central"],
        nearbyEn: ["Templo Mayor", "Palacio de Bellas Artes", "Alameda Central"],
      },
      {
        city: "Mexico City",
        activityEs: "Chapultepec y Roma-Condesa",
        activityEn: "Chapultepec and Roma-Condesa",
        nearbyEs: ["Museo Nacional de Antropologia", "Castillo de Chapultepec", "Parque Mexico"],
        nearbyEn: ["Anthropology Museum", "Chapultepec Castle", "Parque Mexico"],
      },
      {
        city: "Mexico City",
        activityEs: "Coyoacan y San Angel",
        activityEn: "Coyoacan and San Angel",
        nearbyEs: ["Frida Kahlo Museum", "Viveros", "Mercado de Coyoacan"],
        nearbyEn: ["Frida Kahlo Museum", "Viveros", "Coyoacan Market"],
      },
    ];
  }

  return [];
}

function buildNearbyNote(
  input: InitialTripPlanInput,
  cluster: NearbyCluster,
  season: string
) {
  const places = input.locale === "es" ? cluster.nearbyEs : cluster.nearbyEn;
  const prefix = input.locale === "es" ? "Cerca" : "Nearby";
  const suffix =
    input.locale === "es"
      ? `Ajusta el ritmo por ${season}.`
      : `Adjust the pace for ${season}.`;

  return `${prefix}: ${places.join(", ")}. ${suffix}`;
}

function buildGenericNearbyNote(input: InitialTripPlanInput, season: string) {
  return input.locale === "es"
    ? `Cerca: casco historico, mercado local, mirador o parque principal. Ajusta el ritmo por ${season}.`
    : `Nearby: historic center, local market, viewpoint, or main park. Adjust the pace for ${season}.`;
}

export function buildFallbackInitialPlan(input: InitialTripPlanInput): InitialTripPlan {
  const days = Math.max(1, Math.round(input.durationDays || 1));
  const destination = input.destination || (input.locale === "es" ? "destino" : "destination");
  const origin = input.origin || (input.locale === "es" ? "origen" : "origin");
  const season = getSeason(input.startDate, input.locale);
  const nearbyClusters = getNearbyClusters(destination);

  const itinerary = Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const isFirst = day === 1;
    const isLast = day === days;
    const isShort = days <= 3;
    const cluster = nearbyClusters[index % Math.max(nearbyClusters.length, 1)];
    const clusterActivity = cluster
      ? input.locale === "es"
        ? cluster.activityEs
        : cluster.activityEn
      : "";
    const city = cluster?.city || destination;

    if (input.locale === "es") {
      return {
        day,
        date: dateForDay(input.startDate, day),
        city,
        activity: clusterActivity || (isFirst
          ? `Llegada desde ${origin} y primera toma de contacto`
          : isLast
            ? "Ultimo paseo, compras practicas y vuelta"
            : day % 3 === 0 && !isShort
              ? "Excursion cercana o barrio alternativo"
              : day % 2 === 0
                ? "Ruta cultural, comida local y tarde flexible"
                : "Imprescindibles del destino y paseo por zonas centrales"),
        notes: cluster ? buildNearbyNote(input, cluster, season) : buildGenericNearbyNote(input, season),
      };
    }

    return {
      day,
      date: dateForDay(input.startDate, day),
      city,
      activity: clusterActivity || (isFirst
        ? `Arrival from ${origin} and first orientation walk`
        : isLast
          ? "Final walk, practical shopping, and return"
          : day % 3 === 0 && !isShort
            ? "Nearby day trip or alternative neighborhood"
            : day % 2 === 0
              ? "Culture route, local food, and flexible afternoon"
              : "Destination highlights and central area walk"),
      notes: cluster ? buildNearbyNote(input, cluster, season) : buildGenericNearbyNote(input, season),
    };
  });

  const checklist =
    input.locale === "es"
      ? [
          ["Flights", `Confirmar transporte desde ${origin} a ${destination}`, "Guarda billetes, horarios y localizadores."],
          ["Accommodation", "Confirmar alojamiento", "Revisa check-in, deposito, direccion y contacto."],
          ["Documentation", "Revisar documento de identidad o pasaporte", "Comprueba validez y requisitos segun destino."],
          ["Documentation", "Guardar copias digitales", "Pasaporte, reservas, seguro y documentos importantes."],
          ["Health", "Preparar botiquin basico", "Medicina personal, analgesico, tiritas y proteccion solar si aplica."],
          ["Technology/SIM", "Preparar cargadores, adaptador y bateria externa", "Ten un plan para datos moviles o roaming."],
          ["Reservations", "Revisar reservas clave", "Alojamiento, transporte interno y actividades con hora fija."],
          ["Activities", "Reservar actividades sensibles a temporada", `Ten en cuenta clima y demanda de ${season}.`],
          ["Others", "Preparar ropa segun epoca del ano", `Ajusta capas, calzado y lluvia/calor para ${season}.`],
          ["Others", "Compartir plan con acompanantes", `${input.travelers} viajero(s): confirma presupuesto, horarios y prioridades.`],
        ]
      : [
          ["Flights", `Confirm transport from ${origin} to ${destination}`, "Save tickets, times, and booking references."],
          ["Accommodation", "Confirm accommodation", "Check check-in, deposit, address, and contact details."],
          ["Documentation", "Check ID or passport", "Review validity and destination requirements."],
          ["Documentation", "Save digital copies", "Passport, bookings, insurance, and important documents."],
          ["Health", "Prepare a basic first-aid kit", "Personal medicine, painkillers, plasters, and sun protection if relevant."],
          ["Technology/SIM", "Pack chargers, adapter, and power bank", "Have a mobile data or roaming plan."],
          ["Reservations", "Review key bookings", "Accommodation, internal transport, and timed activities."],
          ["Activities", "Book season-sensitive activities", `Account for ${season} weather and demand.`],
          ["Others", "Pack clothes for the season", `Adjust layers, shoes, and rain/heat gear for ${season}.`],
          ["Others", "Share the plan with travelers", `${input.travelers} traveler(s): confirm budget, timing, and priorities.`],
        ];

  return {
    source: "fallback",
    itinerary,
    checklist: checklist.map(([category, task, notes]) => ({
      category,
      task,
      notes,
    })),
  };
}

function normalizeInitialPlan(
  raw: RawInitialTripPlan,
  input: InitialTripPlanInput,
  fallback: InitialTripPlan
): InitialTripPlan {
  const days = Math.max(1, Math.round(input.durationDays || 1));
  const rawItinerary = Array.isArray(raw.itinerary) ? raw.itinerary : [];
  const rawChecklist = Array.isArray(raw.checklist) ? raw.checklist : [];

  const itinerary = Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const item =
      rawItinerary.find((candidate) => Number(candidate.day) === day) ||
      rawItinerary[index] ||
      fallback.itinerary[index];

    return {
      day,
      date: dateForDay(input.startDate, day),
      city: cleanText(item?.city, input.destination),
      activity: cleanText(item?.activity, fallback.itinerary[index]?.activity),
      notes: cleanText(item?.notes, fallback.itinerary[index]?.notes),
    };
  });

  const checklist = rawChecklist
    .map((item) => ({
      category: CHECKLIST_CATEGORIES.includes(item.category as any)
        ? String(item.category)
        : "Others",
      task: cleanText(item.task),
      notes: cleanText(item.notes),
    }))
    .filter((item) => item.task)
    .slice(0, 18);

  return {
    source: "ai",
    itinerary,
    checklist: checklist.length >= 6 ? checklist : fallback.checklist,
  };
}

function extractOutputText(data: any) {
  if (typeof data?.output_text === "string") return data.output_text;

  const fromOutput = Array.isArray(data?.output)
    ? data.output
        .flatMap((item: any) => item?.content || [])
        .map((content: any) => content?.text || "")
        .join("")
    : "";

  if (fromOutput) return fromOutput;
  throw new Error("OpenAI response did not include output text");
}

export async function buildInitialTripPlan(
  input: InitialTripPlanInput
): Promise<InitialTripPlan> {
  const startedAt = Date.now();
  const fallback = buildFallbackInitialPlan(input);
  const apiKey = getOpenAIKey();

  if (!apiKey) {
    await logAiUsage({
      endpoint: "trip-initial-plan",
      model: MODEL,
      source: "fallback",
      userId: input.userId,
      tripId: input.tripId,
      durationMs: Date.now() - startedAt,
      status: "missing_api_key",
      metadata: {
        origin: input.origin,
        destination: input.destination,
        durationDays: input.durationDays,
      },
    });
    return fallback;
  }

  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["itinerary", "checklist"],
    properties: {
      itinerary: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["day", "city", "activity", "notes"],
          properties: {
            day: { type: "number", minimum: 1 },
            city: { type: "string" },
            activity: { type: "string" },
            notes: { type: "string" },
          },
        },
      },
      checklist: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["category", "task", "notes"],
          properties: {
            category: {
              type: "string",
              enum: CHECKLIST_CATEGORIES,
            },
            task: { type: "string" },
            notes: { type: "string" },
          },
        },
      },
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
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
              "You are Tripilot AI. Create an initial trip itinerary and checklist. Use origin, destination, exact trip length, dates, season, and traveler count. Return practical, specific suggestions, not marketing copy. The itinerary must contain exactly one item per trip day, with day numbers from 1 to durationDays. Each itinerary day must be built around a compact nearby cluster: activity names one concrete area or main place, and notes start with 'Cerca:' in Spanish or 'Nearby:' in English followed by 2-4 specific nearby sights, markets, viewpoints, parks, museums, or food streets that can realistically be visited together with low transfer friction. Avoid generic text such as main sights, flexible time, or city center unless paired with named nearby places. The checklist should be useful before departure and adapted to season, route, documents, health, connectivity, reservations, and activities. Keep each field concise. Respond in the requested locale.",
          },
          {
            role: "user",
            content: JSON.stringify({
              origin: input.origin,
              destination: input.destination,
              startDate: formatIsoDate(input.startDate),
              endDate: formatIsoDate(input.endDate),
              durationDays: input.durationDays,
              travelers: input.travelers,
              season: getSeason(input.startDate, input.locale),
              locale: input.locale,
            }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "tripilot_initial_trip_plan",
            strict: true,
            schema,
          },
        },
        store: false,
        max_output_tokens: 1800,
      }),
    });

    if (!response.ok) {
      const details = await response.text().catch(() => "");
      await logAiUsage({
        endpoint: "trip-initial-plan",
        model: MODEL,
        source: "fallback",
        userId: input.userId,
        tripId: input.tripId,
        durationMs: Date.now() - startedAt,
        status: `openai_${response.status}`,
        errorMessage: details,
        metadata: {
          origin: input.origin,
          destination: input.destination,
          durationDays: input.durationDays,
        },
      });
      return fallback;
    }

    const data = await response.json();
    const normalized = normalizeInitialPlan(
      JSON.parse(extractOutputText(data)),
      input,
      fallback
    );

    await logAiUsage({
      endpoint: "trip-initial-plan",
      model: MODEL,
      source: "ai",
      userId: input.userId,
      tripId: input.tripId,
      usage: data.usage,
      durationMs: Date.now() - startedAt,
      status: "ok",
      metadata: {
        origin: input.origin,
        destination: input.destination,
        durationDays: input.durationDays,
      },
    });

    return normalized;
  } catch (error) {
    await captureAppError(error, {
      source: "ai",
      userId: input.userId,
      tripId: input.tripId,
      path: "/api/trips",
      metadata: {
        origin: input.origin,
        destination: input.destination,
        durationDays: input.durationDays,
      },
    });
    await logAiUsage({
      endpoint: "trip-initial-plan",
      model: MODEL,
      source: "fallback",
      userId: input.userId,
      tripId: input.tripId,
      durationMs: Date.now() - startedAt,
      status:
        error instanceof DOMException && error.name === "AbortError"
          ? "timeout"
          : "request_failed",
      errorMessage: error instanceof Error ? error.message : String(error),
      metadata: {
        origin: input.origin,
        destination: input.destination,
        durationDays: input.durationDays,
      },
    });
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
