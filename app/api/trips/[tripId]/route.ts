import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyTripOwnership } from "@/lib/auth";
import { validateTripName } from "@/lib/tripLimits";

interface CityBody {
  name: string;
  country?: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
}

async function getTripFinancialSummary(tripId: number) {
  const [budgets, expenses] = await Promise.all([
    prisma.budget.findMany({
      where: { tripId },
      select: { budget: true },
    }),
    prisma.expense.findMany({
      where: { tripId },
      select: { amount: true },
    }),
  ]);

  return {
    totalBudget: budgets.reduce(
      (sum, budget) => sum + (Number(budget.budget) || 0),
      0
    ),
    spentSoFar: expenses.reduce(
      (sum, expense) => sum + (Number(expense.amount) || 0),
      0
    ),
  };
}

// GET: trip data plus real budget and expense totals.
export async function GET(
  req: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const { tripId } = await context.params;
    const id = Number(tripId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid tripId" }, { status: 400 });
    }

    const { error } = await verifyTripOwnership(id);
    if (error) return error;

    const trip = await prisma.trip.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        origin: true,
        startDate: true,
        endDate: true,
        durationDays: true,
        travelers: true,
        targetBudget: true,
        createdAt: true,
        latitude: true,
        longitude: true,
        description: true,
        cities: true,
        hasCompletedBudgetSetup: true,
        hasPaidForecast: true,
      },
    });

    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    const { totalBudget, spentSoFar } = await getTripFinancialSummary(id);

    return NextResponse.json({
      id: trip.id,
      name: trip.name,
      origin: trip.origin || "",
      startDate: trip.startDate,
      endDate: trip.endDate,
      durationDays: trip.durationDays,
      travelers: Number(trip.travelers) || 1,
      targetBudget: trip.targetBudget,
      totalBudget,
      spentSoFar,
      latitude: trip.latitude,
      longitude: trip.longitude,
      description: trip.description || "",
      cities: Array.isArray(trip.cities) ? trip.cities : [],
      hasCompletedBudgetSetup: trip.hasCompletedBudgetSetup,
      hasPaidForecast: trip.hasPaidForecast,
    });
  } catch (error) {
    console.error("GET /api/trips/[tripId] error:", error);
    return NextResponse.json({ error: "Failed to fetch trip" }, { status: 500 });
  }
}

// PUT: update trip data and return refreshed financial totals.
export async function PUT(
  req: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const { tripId } = await context.params;
    const id = Number(tripId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid tripId" }, { status: 400 });
    }

    const { error } = await verifyTripOwnership(id);
    if (error) return error;

    const body = await req.json();
    const tripName = validateTripName(body.name);
    if (!tripName.ok) {
      return NextResponse.json({ error: tripName.error }, { status: 400 });
    }
    const origin = typeof body.origin === "string" ? body.origin.trim() : "";
    const durationDays = parseInt(body.durationDays, 10);
    const travelers = parseInt(body.travelers, 10);
    const targetBudget = Number(body.targetBudget);
    const latitude = parseFloat(body.latitude);
    const longitude = parseFloat(body.longitude);

    if (isNaN(durationDays) || isNaN(travelers)) {
      return NextResponse.json(
        { error: "Invalid number values" },
        { status: 400 }
      );
    }

    const description = typeof body.description === "string" ? body.description : "";
    const citiesData = Array.isArray(body.cities)
      ? (body.cities as CityBody[]).map((city) => ({
          name: city.name || (city as any),
          country: city.country || "",
          latitude:
            city.latitude !== undefined ? parseFloat(city.latitude as any) : undefined,
          longitude:
            city.longitude !== undefined
              ? parseFloat(city.longitude as any)
              : undefined,
        }))
      : [];

    const updated = await prisma.trip.update({
      where: { id },
      data: {
        name: tripName.name,
        origin: origin || null,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        durationDays,
        travelers,
        targetBudget:
          Number.isFinite(targetBudget) && targetBudget > 0
            ? targetBudget
            : null,
        latitude: isNaN(latitude) ? null : latitude,
        longitude: isNaN(longitude) ? null : longitude,
        description,
        cities: citiesData,
      },
    });

    const { totalBudget, spentSoFar } = await getTripFinancialSummary(id);

    return NextResponse.json({
      message: "Trip updated successfully",
      updated,
      totalBudget,
      spentSoFar,
      targetBudget: updated.targetBudget,
      origin: updated.origin,
      latitude: updated.latitude,
      longitude: updated.longitude,
    });
  } catch (error) {
    console.error("PUT /api/trips/[tripId] error:", error);
    return NextResponse.json({ error: "Failed to update trip" }, { status: 500 });
  }
}

// DELETE: remove a trip and its related data.
export async function DELETE(
  req: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const { tripId } = await context.params;
    const id = Number(tripId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid tripId" }, { status: 400 });
    }

    const { error } = await verifyTripOwnership(id);
    if (error) return error;

    await prisma.budget.deleteMany({ where: { tripId: id } });
    await prisma.expense.deleteMany({ where: { tripId: id } });
    await prisma.itinerary.deleteMany({ where: { tripId: id } });
    await prisma.reservation.deleteMany({ where: { tripId: id } });
    await prisma.checklist.deleteMany({ where: { tripId: id } });
    await prisma.trip.delete({ where: { id } });

    return NextResponse.json({
      message: "Trip and related data deleted successfully",
    });
  } catch (error) {
    console.error("DELETE /api/trips/[tripId] error:", error);
    return NextResponse.json({ error: "Failed to delete trip" }, { status: 500 });
  }
}
