import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyTripOwnership } from "@/lib/auth";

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
    const { tripId, categories } = await req.json();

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


    // Marcar wizard como completado
    await prisma.trip.update({
      where: { id: trip.id },
      data: { hasCompletedBudgetSetup: true },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Budget setup error:", err);
    return NextResponse.json({ error: "Failed to setup budget" }, { status: 500 });
  }
}
