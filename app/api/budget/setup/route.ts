import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyTripOwnership } from "@/lib/auth";
import { buildFallbackInitialPlan } from "@/lib/tripInitialPlan";
import type { Trip } from "@prisma/client";

const CATEGORY_TYPE_MAP: Record<string, "fixed" | "variable" | "mixed"> = {
  Flights: "fixed",
  Documentation: "fixed",
  Health: "fixed",
  Accommodation: "mixed",
  "Internal Transport": "mixed",
  Activities: "mixed",
  "Technology/SIM": "mixed",
  Others: "mixed",
  Meals: "variable",
};


export async function POST(req: Request) {
  try {
    const { tripId, categories, aiProposal, locale } = await req.json();

    if (!tripId || !Array.isArray(categories)) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    const { trip, error } = await verifyTripOwnership(Number(tripId));
    if (error) return error;

    // Crear / actualizar budgets
    await prisma.budget.deleteMany({ where: { tripId: trip.id } });

    const selectedCategories = categories.filter(
      (category) => Number(category.value) > 0
    );

    if (selectedCategories.length > 0) {
      await prisma.budget.createMany({
        data: selectedCategories.map((category) => ({
          tripId: trip.id,
          category: category.key,
          budget: Number(category.value) || 0,
          spent: 0,
          overbudget: 0,
          percentage: 0,
          type: CATEGORY_TYPE_MAP[category.key] ?? "mixed",
        })),
      });
    }


    // Marcar wizard como completado y guardar auditoría de la propuesta IA.
    const proposal =
      aiProposal && typeof aiProposal === "object" ? aiProposal : null;
    await prisma.trip.update({
      where: { id: trip.id },
      data: {
        hasCompletedBudgetSetup: true,
        budgetSetupSource:
          proposal?.source === "ai" || proposal?.source === "fallback"
            ? proposal.source
            : null,
        budgetSetupFit:
          typeof proposal?.fit === "string" ? proposal.fit : null,
        budgetSetupRecommendedBudget: Number.isFinite(
          Number(proposal?.recommendedBudget)
        )
          ? Number(proposal.recommendedBudget)
          : null,
        budgetSetupRouteContext:
          proposal?.routeContext && typeof proposal.routeContext === "object"
            ? proposal.routeContext
            : undefined,
        budgetSetupAiProposal: proposal || undefined,
        budgetSetupUpdatedAt: new Date(),
      },
    });

    await seedTripPlanning({
      trip,
      selectedCategories,
      aiProposal: proposal,
      locale: locale === "es" ? "es" : "en",
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Budget setup error:", err);
    return NextResponse.json({ error: "Failed to setup budget" }, { status: 500 });
  }
}

async function seedTripPlanning({
  trip,
  selectedCategories,
  aiProposal,
  locale,
}: {
  trip: Trip;
  selectedCategories: Array<{ key: string; value: number }>;
  aiProposal: any;
  locale: "en" | "es";
}) {
  const [checklistCount, itinerary] = await Promise.all([
    prisma.checklist.count({ where: { tripId: trip.id } }),
    prisma.itinerary.findMany({ where: { tripId: trip.id }, orderBy: { day: "asc" } }),
  ]);

  if (checklistCount === 0) {
    const checklist = buildChecklistSeed(selectedCategories, aiProposal, locale);
    if (checklist.length > 0) {
      await prisma.checklist.createMany({
        data: checklist.map((item) => ({ ...item, tripId: trip.id })),
      });
    }
  }

  const itineraryIsBlank =
    itinerary.length === 0 ||
    itinerary.every(
      (item) => !item.city?.trim() && !item.activity?.trim() && !item.notes?.trim()
    );

  if (itineraryIsBlank) {
    await prisma.itinerary.deleteMany({ where: { tripId: trip.id } });
    await prisma.itinerary.createMany({
      data: buildItinerarySeed(trip, locale),
    });
  }
}

function buildChecklistSeed(
  categories: Array<{ key: string; value: number }>,
  aiProposal: any,
  locale: "en" | "es"
) {
  const amountByCategory = new Map(
    categories.map((category) => [category.key, Number(category.value) || 0])
  );
  const routeContext = aiProposal?.routeContext || {};
  const hasCategory = (key: string) => (amountByCategory.get(key) || 0) > 0;
  const es = locale === "es";
  const items: Array<{ category: string; task: string; notes: string; done: boolean }> = [
    {
      category: "Reservations",
      task: es ? "Registrar reservas importantes" : "Add key reservations",
      notes: es
        ? "Incluye vuelos, alojamiento, transporte y actividades ya reservadas."
        : "Include flights, stays, transport, and booked activities.",
      done: false,
    },
    {
      category: "Expenses",
      task: es ? "Añadir gastos ya pagados" : "Add expenses already paid",
      notes: es
        ? "Marca las reservas pagadas con el tick para no duplicar costes."
        : "Mark paid reservations with the tick so costs are not duplicated.",
      done: false,
    },
    {
      category: "Others",
      task: es ? "Guardar método de pago alternativo" : "Prepare a backup payment method",
      notes: es
        ? "Lleva una tarjeta o método alternativo para emergencias."
        : "Keep a backup card or payment method for emergencies.",
      done: false,
    },
  ];

  if (hasCategory("Flights")) {
    items.push({
      category: "Flights",
      task: es ? "Revisar horarios, equipaje y check-in" : "Review times, baggage, and check-in",
      notes: es
        ? "Comprueba si el equipaje está incluido y guarda las tarjetas de embarque."
        : "Check baggage rules and save boarding passes.",
      done: false,
    });
  }

  if (hasCategory("Accommodation")) {
    items.push({
      category: "Accommodation",
      task: es ? "Confirmar alojamiento y hora de entrada" : "Confirm stay and check-in time",
      notes: es
        ? "Guarda dirección, contacto y condiciones de cancelación."
        : "Save address, contact details, and cancellation rules.",
      done: false,
    });
  }

  if (hasCategory("Activities")) {
    items.push({
      category: "Activities",
      task: es ? "Reservar actividades clave" : "Book key activities",
      notes: es
        ? "Prioriza lo que tenga cupo limitado o suba de precio."
        : "Prioritize limited-capacity or price-sensitive activities.",
      done: false,
    });
  }

  if (hasCategory("Documentation") || routeContext.requiresDocumentationBudget) {
    items.push({
      category: "Documentation",
      task: es ? "Comprobar visado, ETA o documentación pagada" : "Check visa, ETA, or paid documentation",
      notes: es
        ? "Solo aplica si el destino lo requiere por origen, pasaporte o duración."
        : "Only applies when required by origin, passport, destination, or stay length.",
      done: false,
    });
  }

  if (hasCategory("Health") || routeContext.requiresHealthBudget) {
    items.push({
      category: "Health",
      task: es ? "Revisar seguro, vacunas o medicación" : "Review insurance, vaccines, or medication",
      notes: es
        ? "Incluye solo lo necesario para el destino y el tipo de viaje."
        : "Include only what the destination and trip type actually require.",
      done: false,
    });
  }

  if (hasCategory("Technology/SIM") || routeContext.requiresSim) {
    items.push({
      category: "Technology/SIM",
      task: es ? "Decidir roaming, SIM o eSIM" : "Decide roaming, SIM, or eSIM",
      notes: es
        ? "Para viajes cortos o zonas con roaming incluido puede no hacer falta."
        : "For short trips or included-roaming areas it may not be needed.",
      done: false,
    });
  }

  return items;
}

function buildItinerarySeed(trip: Trip, locale: "en" | "es") {
  const plan = buildFallbackInitialPlan({
    locale,
    origin: trip.origin || "",
    destination: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    durationDays: trip.durationDays,
    travelers: trip.travelers,
  });

  return plan.itinerary.map((item) => ({
    tripId: trip.id,
    day: item.day,
    date: item.date,
    city: item.city,
    activity: item.activity,
    notes: item.notes,
  }));

  const days = Math.max(1, Math.min(trip.durationDays || 1, 31));
  const es = locale === "es";
  const destination = trip.name;

  return Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const date = new Date(trip.startDate.getTime() + index * 86400000);
    const isFirst = day === 1;
    const isLast = day === days && days > 1;
    const activity = isFirst
      ? es
        ? "Llegada, orientación y paseo ligero"
        : "Arrival, orientation, and light walk"
      : isLast
        ? es
          ? "Últimas visitas y salida"
          : "Final stops and departure"
        : es
          ? `Día ${day}: visitas principales y tiempo flexible`
          : `Day ${day}: main sights and flexible time`;

    return {
      tripId: trip.id,
      day,
      date,
      city: destination,
      activity,
      notes: es
        ? "Propuesta inicial creada al guardar el presupuesto. Ajusta sitios concretos cuando cierres el plan."
        : "Initial proposal created when saving the budget. Replace with specific places once the plan is clearer.",
    };
  });
}
