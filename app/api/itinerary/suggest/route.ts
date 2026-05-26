import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyTripOwnership } from "@/lib/auth";
import { buildInitialTripPlan } from "@/lib/tripInitialPlan";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const tripId = Number(body.tripId);
  const locale = body.locale === "es" ? "es" : "en";

  if (!tripId || Number.isNaN(tripId)) {
    return NextResponse.json({ error: "Invalid tripId" }, { status: 400 });
  }

  const { trip, session, error } = await verifyTripOwnership(tripId);
  if (error) return error;
  if (!trip || !session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const plan = await buildInitialTripPlan({
    tripId: trip.id,
    userId: Number(session.user.id),
    locale,
    origin: trip.origin || "",
    destination: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    durationDays: trip.durationDays,
    travelers: trip.travelers,
  });

  await prisma.itinerary.deleteMany({ where: { tripId: trip.id } });
  await prisma.itinerary.createMany({
    data: plan.itinerary.map((item) => ({
      tripId: trip.id,
      day: item.day,
      date: item.date,
      city: item.city,
      activity: item.activity,
      notes: item.notes,
    })),
  });

  const itinerary = await prisma.itinerary.findMany({
    where: { tripId: trip.id },
    orderBy: { day: "asc" },
  });

  return NextResponse.json({ source: plan.source, itinerary });
}
