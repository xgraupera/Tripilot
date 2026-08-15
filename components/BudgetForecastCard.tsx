// components/BudgetForecastCard.tsx
"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { useEffect, useState } from "react";
import type {
  BudgetForecastResult,
  ForecastAlert,
} from "@/lib/forecast/budgetForecast";
import { getCategoryLabel } from "@/lib/tripCategories";
import { showToast } from "@/components/ui/feedback";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

type ForecastLabels = {
  title: string;
  totalForecast: string;
  budget: string;
  remaining: string;
  over: string;
  onTrack: string;
  overMessage: string;
  emptyTip: string;
  lockedTitle: string;
  unlockTrip: string;
  goPremium: string;
  unlocking: string;
  startingPremium: string;
  unlockFailed: string;
  premiumFailed: string;
  noCheckoutUrl: string;
  alertsTitle: string;
  noAlertsTitle: string;
  noAlertsDescription: string;
};

interface Props {
  forecast: BudgetForecastResult | null;
  totalBudget: number;
  tripId: number;
  locale?: "en" | "es";
  labels?: Partial<ForecastLabels>;
  eyebrow?: string;
  accessRefreshKey?: number;
}

const fallbackLabels: ForecastLabels = {
  title: "Budget Forecast",
  totalForecast: "Forecast total",
  budget: "Budget",
  remaining: "Remaining",
  over: "Over budget",
  onTrack: "You are on track with your budget.",
  overMessage: "You are expected to exceed your budget by {{amount}}.",
  emptyTip:
    "Add budgets, reservations, and real expenses to get useful forecast alerts.",
  lockedTitle: "Budget alerts are locked",
  unlockTrip: "Unlock alerts for this trip",
  goPremium: "Go Premium",
  unlocking: "Opening payment...",
  startingPremium: "Opening Premium...",
  unlockFailed: "Could not start trip payment",
  premiumFailed: "Could not start Premium",
  noCheckoutUrl: "No checkout URL returned",
  alertsTitle: "Active alerts",
  noAlertsTitle: "No critical alerts",
  noAlertsDescription:
    "Reservations, fixed costs, and daily spending pace fit inside the current budget.",
};

const SHOW_LOCKED_ALERTS_IN_LOCAL_DEV = false;

function formatMoney(value: number) {
  return `${value.toFixed(2)} EUR`;
}

function formatAlert(alert: ForecastAlert, locale: "en" | "es") {
  const t = locale === "es" ? es : en;
  const category = getCategoryLabel(alert.category, t);
  const values = {
    amount: formatMoney(alert.amount),
    budget: formatMoney(alert.budget),
    forecast: formatMoney(alert.forecast),
    spent: formatMoney(alert.spent),
    reservations: formatMoney(alert.reservations),
    linked: formatMoney(alert.linkedReservationExpenses),
    variable: formatMoney(alert.projectedVariable),
  };

  if (locale === "es") {
    switch (alert.kind) {
      case "missing_budget":
        return {
          title: `${category}: falta presupuesto`,
          description: `Hay costes previstos por ${values.forecast}, pero esta categoría no tiene presupuesto asignado.`,
        };
      case "reservations_over_budget":
        return {
          title: `${category}: reservas por encima del presupuesto`,
          description: `Las reservas y gastos vinculados suman ${values.reservations} frente a un presupuesto de ${values.budget}. Con los gastos registrados, el forecast queda en ${values.forecast}, ${values.amount} por encima del límite.`,
        };
      case "fixed_spent_over_budget":
        return {
          title: `${category}: gasto fijo excedido`,
          description: `Los gastos y reservas fijas previstos llegan a ${values.forecast}, por encima del presupuesto de ${values.budget}.`,
        };
      case "variable_pace_over_budget":
        return {
          title: `${category}: ritmo de gasto alto`,
          description: `Con ${alert.daysElapsed} días registrados, llevas ${values.spent}. Si sigues igual, el forecast acabará en ${values.forecast}, ${values.amount} por encima del presupuesto.`,
        };
      case "mixed_pace_over_budget":
        return {
          title: `${category}: reservas + ritmo diario en riesgo`,
          description: `Reservas por ${values.reservations} más gasto diario proyectado de ${values.variable} dan un forecast de ${values.forecast}, ${values.amount} por encima del presupuesto.`,
        };
    }
  }

  switch (alert.kind) {
    case "missing_budget":
      return {
        title: `${category}: missing budget`,
        description: `There are expected costs of ${values.forecast}, but this category has no budget assigned.`,
      };
    case "reservations_over_budget":
      return {
          title: `${category}: reservations exceed budget`,
        description: `Reservations and linked expenses add up to ${values.reservations} against a ${values.budget} budget. With tracked expenses included, the forecast is ${values.forecast}, ${values.amount} over the limit.`,
      };
    case "fixed_spent_over_budget":
      return {
        title: `${category}: fixed cost exceeded`,
        description: `Fixed expenses and reservations are expected to reach ${values.forecast}, above the ${values.budget} budget.`,
      };
    case "variable_pace_over_budget":
      return {
        title: `${category}: spending pace is high`,
        description: `After ${alert.daysElapsed} tracked days, spending is ${values.spent}. At this pace, the forecast ends at ${values.forecast}, ${values.amount} over budget.`,
      };
    case "mixed_pace_over_budget":
      return {
        title: `${category}: bookings + daily pace at risk`,
        description: `${values.reservations} in reservations plus a projected daily spend of ${values.variable} produce a ${values.forecast} forecast, ${values.amount} over budget.`,
      };
  }
}

export default function BudgetForecastCard({
  forecast,
  totalBudget,
  tripId,
  locale = "en",
  labels,
  eyebrow,
  accessRefreshKey = 0,
}: Props) {
  const copy = { ...fallbackLabels, ...labels };
  const [access, setAccess] = useState<{
    premium: boolean;
    tripPaid: boolean;
  } | null>(null);
  const [unlockingTrip, setUnlockingTrip] = useState(false);
  const [startingPremium, setStartingPremium] = useState(false);

  useEffect(() => {
    let isMounted = true;

    fetch(`/api/trip-access?tripId=${tripId}`)
      .then((response) => response.json())
      .then((data) => {
        if (isMounted) setAccess(data);
      })
      .catch(() => {
        if (isMounted) setAccess({ premium: false, tripPaid: false });
      });

    return () => {
      isMounted = false;
    };
  }, [tripId, accessRefreshKey]);

  if (!forecast) return null;

  const unlockTrip = async () => {
    if (unlockingTrip) return;

    setUnlockingTrip(true);
    try {
      const response = await fetch("/api/pay/trip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, returnTo: "budget" }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || copy.unlockFailed);
      }

      if (!data.url) {
        throw new Error(copy.noCheckoutUrl);
      }

      window.location.href = data.url;
    } catch (error) {
      console.error(error);
      showToast({ title: copy.unlockFailed, variant: "error" });
      setUnlockingTrip(false);
    }
  };

  const goPremium = async () => {
    if (startingPremium) return;

    setStartingPremium(true);
    try {
      const response = await fetch("/api/pay/subscription", { method: "POST" });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || copy.premiumFailed);
      }

      if (!data.url) {
        throw new Error(copy.noCheckoutUrl);
      }

      window.location.href = data.url;
    } catch (error) {
      console.error(error);
      showToast({ title: copy.premiumFailed, variant: "error" });
      setStartingPremium(false);
    }
  };

  const budgetTotal = totalBudget || forecast.totalBudget;
  const remaining = budgetTotal - forecast.totalForecast;
  const overBudget = remaining < 0;
  const usagePercent =
    budgetTotal > 0
      ? Math.min((forecast.totalForecast / budgetTotal) * 100, 100)
      : 0;
  const canReadAlerts =
    SHOW_LOCKED_ALERTS_IN_LOCAL_DEV || access?.premium || access?.tripPaid;
  const alertsLocked = forecast.alerts.length > 0 && !canReadAlerts;
  const canShowAlerts = forecast.alerts.length > 0 && canReadAlerts;

  return (
    <section className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
      <div className="grid gap-6 p-5 lg:grid-cols-[0.9fr_1.1fr] lg:p-6">
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              
              <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-black">
                <TrendingUp className="h-5 w-5" />
                {copy.title}
              </h2>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                overBudget
                  ? "bg-red-50 text-red-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {overBudget ? copy.over : copy.remaining}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-2xl bg-zinc-50 p-4">
              <p className="text-sm font-medium text-zinc-500">
                {copy.totalForecast}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-black">
                {formatMoney(forecast.totalForecast)}
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-50 p-4">
              <p className="text-sm font-medium text-zinc-500">{copy.budget}</p>
              <p className="mt-1 text-2xl font-extrabold text-black">
                {formatMoney(budgetTotal)}
              </p>
            </div>
            <div
              className={`rounded-2xl p-4 ${
                overBudget ? "bg-red-50" : "bg-zinc-50"
              }`}
            >
              <p className="text-sm font-medium text-zinc-500">
                {overBudget ? copy.over : copy.remaining}
              </p>
              <p
                className={`mt-1 text-2xl font-extrabold ${
                  overBudget ? "text-red-700" : "text-black"
                }`}
              >
                {formatMoney(Math.abs(remaining))}
              </p>
            </div>
          </div>

          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100">
              <div
                className={`h-full rounded-full ${
                  overBudget ? "bg-red-500" : "bg-black"
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <p className="mt-3 text-sm font-medium text-zinc-600">
              {overBudget
                ? copy.overMessage.replace(
                    "{{amount}}",
                    formatMoney(Math.abs(remaining))
                  )
                : copy.onTrack}
            </p>
          </div>

          {forecast.totalForecast === 0 && (
            <p className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-4 text-sm text-zinc-600">
              {copy.emptyTip}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-100 bg-zinc-50 p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">
              <WalletCards className="h-4 w-4" />
              {copy.alertsTitle}
            </h3>
            {forecast.alerts.length > 0 && (
              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                {forecast.alerts.length}
              </span>
            )}
          </div>

          {alertsLocked && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-black">
                <Lock className="h-4 w-4" />
                {copy.lockedTitle}
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
                <button
                  onClick={unlockTrip}
                  disabled={unlockingTrip || startingPremium}
                  className="h-11 flex-1 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {unlockingTrip ? copy.unlocking : copy.unlockTrip}
                </button>
                <button
                  onClick={goPremium}
                  disabled={unlockingTrip || startingPremium}
                  className="h-11 flex-1 rounded-full border border-zinc-300 bg-white px-5 text-sm font-semibold text-black transition hover:border-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {startingPremium ? copy.startingPremium : copy.goPremium}
                </button>
              </div>
            </div>
          )}

          {!alertsLocked && !canShowAlerts && (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                {copy.noAlertsTitle}
              </p>
              <p className="mt-2 text-sm leading-6 text-emerald-800/80">
                {copy.noAlertsDescription}
              </p>
            </div>
          )}

          {canShowAlerts && (
            <div className="space-y-3">
              {forecast.alerts.map((alert) => {
                const content = formatAlert(alert, locale);

                return (
                  <article
                    key={alert.id}
                    className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 rounded-full bg-red-50 p-2 text-red-700">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-red-800">
                          {content.title}
                        </p>
                        <p className="mt-1 text-sm leading-6 text-zinc-700">
                          {content.description}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                            {formatMoney(alert.amount)}
                          </span>
                          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600">
                            {locale === "es" ? "Previsto" : "Forecast"}{" "}
                            {formatMoney(alert.forecast)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
