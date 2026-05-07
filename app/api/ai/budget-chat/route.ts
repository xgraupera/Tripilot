export const runtime = "nodejs";

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyTripOwnership } from "@/lib/auth";
import { calculateForecast } from "@/lib/forecast/budgetForecast";
import { logAiUsage } from "@/lib/aiUsage";
import { captureAppError } from "@/lib/errorTracking";
import { rateLimit } from "@/lib/rateLimit";

const MODEL = process.env.OPENAI_BUDGET_MODEL || "gpt-5-mini";
const AI_TIMEOUT_MS = 40_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_CALLS = 8;
const BUDGET_CHAT_VERSION = 4;

const globalForAi = globalThis as unknown as {
  tripilotBudgetChatCache?: Map<string, { expiresAt: number; value: BudgetChatResponse }>;
};

const chatCache =
  globalForAi.tripilotBudgetChatCache ??
  (globalForAi.tripilotBudgetChatCache = new Map());

type BudgetChatResponse = {
  source: "ai" | "fallback";
  riskLevel: "ok" | "watch" | "risk";
  answer: string;
  actions: string[];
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

function extractOutputText(data: any) {
  if (typeof data?.output_text === "string") return data.output_text;

  for (const output of data?.output || []) {
    for (const content of output?.content || []) {
      if (typeof content?.text === "string") return content.text;
    }
  }

  return "";
}

function fallbackAnswer(input: {
  locale: "es" | "en";
  totalBudget: number;
  spentSoFar: number;
  pendingReservations: number;
  totalForecast: number;
  alerts: Array<{
    category: string;
    kind: string;
    amount: number;
    budget: number;
    forecast: number;
    spent: number;
  }>;
}): BudgetChatResponse {
  const projected = Math.max(
    input.spentSoFar + input.pendingReservations,
    input.totalForecast
  );
  const ratio = input.totalBudget > 0 ? projected / input.totalBudget : 0;
  const primaryAlert = input.alerts[0];
  const riskLevel =
    input.alerts.some((alert) => alert.kind !== "missing_budget") || ratio > 1
      ? "risk"
      : input.alerts.length > 0 || ratio > 0.85
        ? "watch"
        : "ok";

  if (input.locale === "es") {
    if (primaryAlert) {
      return {
        source: "fallback",
        riskLevel,
        answer: `No vas controlado del todo. La prevision total es ${Math.round(projected)} EUR sobre un presupuesto de ${Math.round(input.totalBudget)} EUR. El punto principal esta en ${primaryAlert.category}: previsto ${Math.round(primaryAlert.forecast)} EUR frente a ${Math.round(primaryAlert.budget)} EUR de presupuesto, con un exceso de ${Math.round(primaryAlert.amount)} EUR.`,
        actions: [
          `Revisa ${primaryAlert.category} antes de subir mas gastos.`,
          "Si la reserva ya esta pagada, crea el gasto desde la reserva para que quede vinculado.",
          "Ajusta el presupuesto de la categoria o compensa en otra partida.",
        ],
      };
    }

    return {
      source: "fallback",
      riskLevel,
      answer:
        input.totalBudget > 0
          ? `Con los datos actuales, llevas ${Math.round(input.spentSoFar)} EUR gastados y ${Math.round(input.pendingReservations)} EUR en reservas pendientes. La prevision es ${Math.round(projected)} EUR sobre un presupuesto de ${Math.round(input.totalBudget)} EUR.`
          : "Todavia no hay presupuesto definido para responder con contexto suficiente.",
      actions:
        riskLevel === "risk"
          ? ["Revisa reservas pendientes.", "Reduce gasto diario o ajusta categorias."]
          : ["Actualiza gastos recientes.", "Marca reservas pagadas cuando correspondan."],
    };
  }

  if (primaryAlert) {
    return {
      source: "fallback",
      riskLevel,
      answer: `You are not fully on track. The total forecast is ${Math.round(projected)} EUR against a ${Math.round(input.totalBudget)} EUR budget. The main issue is ${primaryAlert.category}: ${Math.round(primaryAlert.forecast)} EUR forecast against a ${Math.round(primaryAlert.budget)} EUR budget, ${Math.round(primaryAlert.amount)} EUR over.`,
      actions: [
        `Review ${primaryAlert.category} before adding more costs.`,
        "If the booking is already paid, create the expense from that booking so it stays linked.",
        "Adjust this category budget or compensate in another category.",
      ],
    };
  }

  return {
    source: "fallback",
    riskLevel,
    answer:
      input.totalBudget > 0
        ? `With current data, you have spent ${Math.round(input.spentSoFar)} EUR and have ${Math.round(input.pendingReservations)} EUR in pending bookings. The forecast is ${Math.round(projected)} EUR against a ${Math.round(input.totalBudget)} EUR budget.`
        : "There is no budget defined yet, so there is not enough context to answer reliably.",
    actions:
      riskLevel === "risk"
        ? ["Review pending bookings.", "Reduce daily spend or adjust categories."]
        : ["Update recent expenses.", "Mark bookings as paid when needed."],
  };
}

function normalizeResponse(data: any, fallback: BudgetChatResponse) {
  const parsedRisk = ["ok", "watch", "risk"].includes(data?.riskLevel)
    ? data.riskLevel
    : fallback.riskLevel;
  const riskRank = { ok: 0, watch: 1, risk: 2 } as const;
  const shouldPreferFallback =
    riskRank[parsedRisk as keyof typeof riskRank] <
    riskRank[fallback.riskLevel];
  const riskLevel =
    shouldPreferFallback
      ? fallback.riskLevel
      : (parsedRisk as BudgetChatResponse["riskLevel"]);

  return {
    source: "ai",
    riskLevel,
    answer:
      shouldPreferFallback
        ? fallback.answer
        : typeof data?.answer === "string" && data.answer.trim()
        ? data.answer.trim()
        : fallback.answer,
    actions: shouldPreferFallback
      ? fallback.actions
      : Array.isArray(data?.actions)
      ? data.actions.filter((action: unknown) => typeof action === "string")
      : fallback.actions,
  } satisfies BudgetChatResponse;
}

function chatCacheKey(
  userId: number | string,
  tripId: number,
  question: string,
  locale: string,
  dataFingerprint: string
) {
  return JSON.stringify({
    version: BUDGET_CHAT_VERSION,
    userId,
    tripId,
    locale,
    question: question.toLowerCase().trim(),
    dataFingerprint,
  });
}

function getCachedChat(key: string) {
  const cached = chatCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt < Date.now()) {
    chatCache.delete(key);
    return null;
  }
  return cached.value;
}

function setCachedChat(key: string, value: BudgetChatResponse) {
  chatCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function getElapsedDays(startDate: Date, endDate: Date) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const today = new Date();
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  const totalDays = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / 86_400_000) + 1
  );

  if (today <= start) return 0;
  if (today >= end) return totalDays;

  return Math.max(
    1,
    Math.ceil((today.getTime() - start.getTime()) / 86_400_000) + 1
  );
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  const body = await req.json().catch(() => ({}));
  const tripId = Number(body.tripId);
  const question =
    typeof body.question === "string" ? body.question.trim() : "";
  const locale = body.locale === "es" ? "es" : "en";

  if (!tripId || !question) {
    return NextResponse.json(
      { error: "tripId and question are required" },
      { status: 400 }
    );
  }

  const { trip, error } = await verifyTripOwnership(tripId);
  if (error) return error;
  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  const [budgets, expenses, reservations] = await Promise.all([
    prisma.budget.findMany({ where: { tripId } }),
    prisma.expense.findMany({
      where: { tripId },
      orderBy: { date: "desc" },
    }),
    prisma.reservation.findMany({
      where: { tripId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const totalBudget = budgets.reduce(
    (sum, budget) => sum + asNumber(budget.budget),
    0
  );
  const spentSoFar = expenses.reduce(
    (sum, expense) => sum + asNumber(expense.amount),
    0
  );
  const pendingReservations = reservations
    .filter((reservation) => !reservation.confirmed)
    .reduce((sum, reservation) => sum + asNumber(reservation.amount), 0);

  const expenseAmountByReservation = expenses.reduce<Record<number, number>>(
    (acc, expense: any) => {
      const reservationId = Number(expense.reservationId);
      if (Number.isFinite(reservationId) && reservationId > 0) {
        acc[reservationId] = (acc[reservationId] || 0) + asNumber(expense.amount);
      }
      return acc;
    },
    {}
  );

  const elapsedDays = getElapsedDays(trip.startDate, trip.endDate);
  const forecast = calculateForecast({
    totalDays: Math.max(1, Number(trip.durationDays) || 1),
    daysElapsed: elapsedDays,
    budgets: budgets.map((budget) => ({
      category: budget.category,
      budget: asNumber(budget.budget),
      spent: expenses
        .filter((expense) => expense.category === budget.category)
        .reduce((sum, expense) => sum + asNumber(expense.amount), 0),
      planned: reservations
        .filter(
          (reservation) =>
            reservation.category === budget.category && !reservation.confirmed
        )
        .reduce((sum, reservation) => sum + asNumber(reservation.amount), 0),
      reservations: reservations
        .filter((reservation) => reservation.category === budget.category)
        .map((reservation) => ({
          id: reservation.id,
          amount: reservation.amount,
          confirmed: reservation.confirmed,
          linkedExpenseAmount: expenseAmountByReservation[reservation.id] || 0,
        })),
      type:
        budget.type === "fixed" ||
        budget.type === "variable" ||
        budget.type === "mixed"
          ? budget.type
          : "mixed",
    })),
  });

  const fallback = fallbackAnswer({
    locale,
    totalBudget,
    spentSoFar,
    pendingReservations,
    totalForecast: forecast.totalForecast,
    alerts: forecast.alerts.map((alert) => ({
      category: alert.category,
      kind: alert.kind,
      amount: alert.amount,
      budget: alert.budget,
      forecast: alert.forecast,
      spent: alert.spent,
    })),
  });

  const apiKey = getOpenAIKey();

  if (!apiKey) {
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: "fallback",
      userId: trip.userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "missing_api_key",
      metadata: { question, locale },
    });
    return NextResponse.json(fallback);
  }

  const dataFingerprint = JSON.stringify({
    origin: trip.origin || "",
    destination: trip.name || "",
    durationDays: trip.durationDays,
    travelers: trip.travelers,
    targetBudget: Math.round(asNumber(trip.targetBudget) * 100),
    budgetCount: budgets.length,
    expenseCount: expenses.length,
    reservationCount: reservations.length,
    totalBudget: Math.round(totalBudget * 100),
    spentSoFar: Math.round(spentSoFar * 100),
    pendingReservations: Math.round(pendingReservations * 100),
    totalForecast: Math.round(forecast.totalForecast * 100),
    alerts: forecast.alerts.map((alert) => [
      alert.id,
      Math.round(alert.amount * 100),
      Math.round(alert.forecast * 100),
    ]),
  });

  const key = chatCacheKey(
    trip.userId,
    tripId,
    question,
    locale,
    dataFingerprint
  );
  const cached = getCachedChat(key);
  if (cached) {
    console.info("Tripilot AI budget chat cache hit", {
      userId: trip.userId,
      tripId,
      model: MODEL,
    });
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: "cache",
      userId: trip.userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "cache_hit",
      metadata: { question, locale, riskLevel: cached.riskLevel },
    });
    return NextResponse.json(cached);
  }

  const limit = await rateLimit({
    key: `ai:budget-chat:${trip.userId}`,
    limit: RATE_LIMIT_MAX_CALLS,
    windowSeconds: RATE_LIMIT_WINDOW_MS / 1000,
  });

  if (!limit.allowed) {
    const limited = {
      ...fallback,
      actions: [
        ...fallback.actions,
        locale === "es"
          ? "Espera unos minutos antes de hacer mas preguntas a la IA."
        : "Wait a few minutes before asking more AI questions.",
      ],
    } satisfies BudgetChatResponse;
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: "fallback",
      userId: trip.userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: "rate_limited",
      metadata: { question, locale, rateLimitSource: limit.source },
    });
    return NextResponse.json(limited);
  }

  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["riskLevel", "answer", "actions"],
    properties: {
      riskLevel: { type: "string", enum: ["ok", "watch", "risk"] },
      answer: { type: "string" },
      actions: {
        type: "array",
        items: { type: "string" },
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
              "You are Tripilot AI. Answer budget questions using only the provided trip data: origin, destination, budgets, real expenses, linked reservation expenses, pending reservations, trip duration, travelers, target budget, and forecast alerts. Be concise, practical, and respond in the requested locale. Never say the trip is controlled when any category alert is over budget. Do not invent bookings, prices, or expenses.",
          },
          {
            role: "user",
            content: JSON.stringify({
              locale,
              question,
              trip: {
                id: trip.id,
                name: trip.name,
                origin: trip.origin,
                destination: trip.name,
                startDate: trip.startDate,
                endDate: trip.endDate,
                durationDays: trip.durationDays,
                travelers: trip.travelers,
                targetBudget: trip.targetBudget,
              },
              totals: {
                targetBudget: trip.targetBudget,
                categoryBudget: totalBudget,
                spentSoFar,
                pendingReservations,
                totalForecast: forecast.totalForecast,
              },
              forecast: {
                totalBudget: forecast.totalBudget,
                totalForecast: forecast.totalForecast,
                alerts: forecast.alerts,
                categories: forecast.categories,
              },
              budgets: budgets.map((budget) => ({
                category: budget.category,
                type: budget.type,
                budget: budget.budget,
              })),
              recentExpenses: expenses.slice(0, 20).map((expense) => ({
                date: expense.date,
                category: expense.category,
                description: expense.description,
                amount: expense.amount,
                reservationId: (expense as any).reservationId,
              })),
              reservations: reservations.map((reservation) => ({
                id: reservation.id,
                category: reservation.category,
                type: reservation.type,
                provider: reservation.provider,
                amount: reservation.amount,
                confirmed: reservation.confirmed,
                linkedExpenseAmount:
                  expenseAmountByReservation[reservation.id] || 0,
                startDate: reservation.startDate,
              })),
            }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "tripilot_budget_chat",
            strict: true,
            schema,
          },
        },
        store: false,
        max_output_tokens: 900,
      }),
    });
  } catch (error) {
    console.error("OpenAI budget chat request failed:", error);
    await captureAppError(error, {
      source: "ai",
      userId: trip.userId,
      tripId,
      path: "/api/ai/budget-chat",
      metadata: { question, locale },
    });
    const timedOut = {
      ...fallback,
      actions: [
        ...fallback.actions,
        locale === "es"
          ? "Tripilot ha usado una lectura local porque la respuesta de IA no llego a tiempo."
          : "Tripilot used a local reading because the AI response did not arrive in time.",
      ],
    } satisfies BudgetChatResponse;
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: "fallback",
      userId: trip.userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: error instanceof DOMException && error.name === "AbortError"
        ? "timeout"
        : "request_failed",
      errorMessage: error instanceof Error ? error.message : String(error),
      metadata: { question, locale },
    });
    return NextResponse.json(timedOut);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    console.error("OpenAI budget chat error:", details);
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: "fallback",
      userId: trip.userId,
      tripId,
      durationMs: Date.now() - startedAt,
      status: `openai_${response.status}`,
      errorMessage: details,
      metadata: { question, locale },
    });
    return NextResponse.json(fallback);
  }

  const data = await response.json();
  const outputText = extractOutputText(data);

  try {
    const normalized = normalizeResponse(JSON.parse(outputText), fallback);
    console.info("Tripilot AI budget chat usage", {
      userId: trip.userId,
      tripId,
      model: MODEL,
      usage: data.usage,
      riskLevel: normalized.riskLevel,
    });
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: normalized.source,
      userId: trip.userId,
      tripId,
      usage: data.usage,
      durationMs: Date.now() - startedAt,
      status: "ok",
      metadata: {
        question,
        locale,
        riskLevel: normalized.riskLevel,
        alertCount: forecast.alerts.length,
        totalForecast: forecast.totalForecast,
        totalBudget,
      },
    });
    setCachedChat(key, normalized);
    return NextResponse.json(normalized);
  } catch (error) {
    console.error("OpenAI budget chat parse error:", error);
    await captureAppError(error, {
      source: "ai",
      userId: trip.userId,
      tripId,
      path: "/api/ai/budget-chat",
      metadata: { question, locale },
    });
    await logAiUsage({
      endpoint: "budget-chat",
      model: MODEL,
      source: "fallback",
      userId: trip.userId,
      tripId,
      usage: data.usage,
      durationMs: Date.now() - startedAt,
      status: "parse_error",
      errorMessage: error instanceof Error ? error.message : String(error),
      metadata: { question, locale },
    });
    return NextResponse.json(fallback);
  }
}
