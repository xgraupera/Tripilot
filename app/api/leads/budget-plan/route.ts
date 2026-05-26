import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import prisma from "@/lib/prisma";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatMoney(value: number) {
  return `${Math.round(value).toLocaleString("en-IE")} EUR`;
}

async function sendBudgetPlanEmail(input: {
  email: string;
  locale: string;
  origin: string;
  destination: string;
  travelers: number;
  days: number;
  budget: number;
  estimatedTotal: number;
  remaining: number;
  risk: string;
  biggestCategory?: string | null;
}) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return false;
  }

  const isEs = input.locale === "es";
  const remainingLabel =
    input.remaining >= 0
      ? isEs
        ? "Margen estimado"
        : "Estimated margin"
      : isEs
        ? "Exceso estimado"
        : "Estimated overspend";

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: input.email,
    subject: isEs
      ? `Tu plan de presupuesto para ${input.destination}`
      : `Your budget plan for ${input.destination}`,
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.55;color:#111">
        <h1 style="margin-bottom:8px">${isEs ? "Tu simulación de Tripilot" : "Your Tripilot simulation"}</h1>
        <p>${isEs ? "Aquí tienes el resumen del plan que has simulado." : "Here is the summary of the plan you simulated."}</p>
        <ul>
          <li><strong>${isEs ? "Ruta" : "Route"}:</strong> ${escapeHtml(input.origin)} → ${escapeHtml(input.destination)}</li>
          <li><strong>${isEs ? "Duración" : "Duration"}:</strong> ${input.days} ${isEs ? "días" : "days"}</li>
          <li><strong>${isEs ? "Viajeros" : "Travelers"}:</strong> ${input.travelers}</li>
          <li><strong>${isEs ? "Presupuesto" : "Budget"}:</strong> ${formatMoney(input.budget)}</li>
          <li><strong>${isEs ? "Coste estimado" : "Estimated cost"}:</strong> ${formatMoney(input.estimatedTotal)}</li>
          <li><strong>${remainingLabel}:</strong> ${formatMoney(Math.abs(input.remaining))}</li>
          <li><strong>${isEs ? "Estado" : "Status"}:</strong> ${escapeHtml(input.risk)}</li>
          ${
            input.biggestCategory
              ? `<li><strong>${isEs ? "Mayor riesgo" : "Biggest risk"}:</strong> ${escapeHtml(input.biggestCategory)}</li>`
              : ""
          }
        </ul>
        <p style="margin-top:20px;color:#555">${isEs ? "Tripilot ofrece estimaciones basadas en tus datos. Los costes reales pueden variar." : "Tripilot provides estimates based on your inputs. Actual travel costs may vary."}</p>
      </div>
    `,
  });

  return true;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!emailPattern.test(email)) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    const locale = body.locale === "es" ? "es" : "en";
    const origin = String(body.origin || "");
    const destination = String(body.destination || "");
    const travelers = Math.max(1, Math.round(asNumber(body.travelers, 1)));
    const days = Math.max(1, Math.round(asNumber(body.days, 1)));
    const budget = asNumber(body.budget);
    const estimatedTotal = asNumber(body.estimatedTotal);
    const remaining = asNumber(body.remaining);
    const risk = String(body.risk || "unknown");
    const biggestCategory =
      typeof body.biggestCategory === "string" ? body.biggestCategory : null;

    if (!origin || !destination || budget <= 0 || estimatedTotal <= 0) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    await prisma.budgetPlanLead.create({
      data: {
        email,
        locale,
        source: typeof body.source === "string" ? body.source : "landing",
        origin,
        destination,
        travelers,
        days,
        budget,
        estimatedTotal,
        remaining,
        risk,
        biggestCategory,
        payload: body,
      },
    });

    let emailSent = false;
    try {
      emailSent = await sendBudgetPlanEmail({
        email,
        locale,
        origin,
        destination,
        travelers,
        days,
        budget,
        estimatedTotal,
        remaining,
        risk,
        biggestCategory,
      });
    } catch (error) {
      console.error("Budget plan email failed:", error);
    }

    return NextResponse.json({ ok: true, emailSent });
  } catch (error) {
    console.error("POST /api/leads/budget-plan error:", error);
    return NextResponse.json({ error: "Failed to save plan" }, { status: 500 });
  }
}
