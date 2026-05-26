import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { validateTripName } from "@/lib/tripLimits";
import { getLocaleFromRequest } from "@/lib/appUrl";
import { buildInitialTripPlan } from "@/lib/tripInitialPlan";

// 🔹 Obtener todos los viajes del usuario
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email)
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { trips: true },
  });

  return NextResponse.json(user?.trips || []);
}

// 🔹 Crear un nuevo viaje
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email)
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const data = await request.json();
  const { name, startDate, endDate, travelers, latitude, longitude } = data;
  const tripName = validateTripName(name);
  if (!tripName.ok) {
    return NextResponse.json({ error: tripName.error }, { status: 400 });
  }
  const origin = typeof data.origin === "string" ? data.origin.trim() : "";
  if (looksInvalidPlace(origin)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 400 });
  }
  if (looksInvalidPlace(tripName.name) || !hasUsableCoordinates(latitude, longitude)) {
    return NextResponse.json(
      { error: "Choose a real destination from the suggestions" },
      { status: 400 }
    );
  }
  const targetBudget = Number(data.targetBudget);

  const start = new Date(startDate);
  const end = new Date(endDate);
  // duración en días (incluye ambos extremos)
  const durationDays =
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  // 🔹 Crear el viaje (sin cambiar nada de tu implementación original)
  const newTrip = await prisma.trip.create({
    data: {
      name: tripName.name,
      origin: origin || null,
      startDate: start,
      endDate: end,
      travelers: parseInt(travelers),
      durationDays,
      targetBudget: Number.isFinite(targetBudget) && targetBudget > 0 ? targetBudget : null,
      latitude: Number(latitude),
      longitude: Number(longitude),
      userId: user.id,
    },
  });

  // 🔹 Generar itinerario inicial SOLO al crear el viaje (si no existe)
  try {
    const initialPlan = await buildInitialTripPlan({
      tripId: newTrip.id,
      userId: user.id,
      locale: getLocaleFromRequest(request),
      origin,
      destination: tripName.name,
      startDate: start,
      endDate: end,
      durationDays,
      travelers: parseInt(travelers),
    });

    await prisma.itinerary.createMany({
      data: initialPlan.itinerary.map((item) => ({
        day: item.day,
        date: item.date,
        city: item.city,
        activity: item.activity,
        notes: item.notes,
        tripId: newTrip.id,
      })),
    });

    await prisma.checklist.createMany({
      data: initialPlan.checklist.map((item) => ({
        tripId: newTrip.id,
        category: item.category,
        task: item.task,
        notes: item.notes,
        done: false,
      })),
    });
  } catch (err) {
    // No interrumpimos la creación del trip si algo falla aquí
    console.error("⚠️ Error generating itinerary automatically:", err);
  }

  return NextResponse.json(newTrip);
}

function looksInvalidPlace(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  return (
    normalized.length < 3 ||
    /^(test|testing|prueba|asdf|qwerty|xxx|hola|hello|destino|destination)$/i.test(
      normalized
    )
  );
}

function hasUsableCoordinates(latitude: unknown, longitude: unknown) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng);
}
