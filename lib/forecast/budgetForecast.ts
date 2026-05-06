// lib/forecast/budgetForecast.ts

type ReservationLike = {
  id?: number | string | null;
  amount?: number | null;
  confirmed?: boolean | null;
  linkedExpenseAmount?: number | null;
};

export type BudgetCategory = {
  category: string;
  budget: number;
  spent: number;
  planned: number;
  reservations: ReservationLike[];
  type: "fixed" | "variable" | "mixed";
};

export type ForecastAlertKind =
  | "missing_budget"
  | "reservations_over_budget"
  | "fixed_spent_over_budget"
  | "variable_pace_over_budget"
  | "mixed_pace_over_budget";

export type ForecastAlert = {
  id: string;
  kind: ForecastAlertKind;
  severity: "warning" | "danger";
  category: string;
  amount: number;
  budget: number;
  forecast: number;
  spent: number;
  reservations: number;
  linkedReservationExpenses: number;
  paidReservations: number;
  pendingReservations: number;
  variableSpent: number;
  projectedVariable: number;
  daysElapsed: number;
  daysLeft: number;
};

export type CategoryForecast = {
  category: string;
  budget: number;
  spent: number;
  planned: number;
  fixedPart: number;
  variablePart: number;
  forecast: number;
  overForecast: number;
  alert: boolean;
  paidReservations: number;
  pendingReservations: number;
  linkedReservationExpenses: number;
  variableSpent: number;
  projectedVariable: number;
  dailyAllowance?: number;
};

export type BudgetForecastResult = {
  categories: CategoryForecast[];
  totalForecast: number;
  totalBudget: number;
  alerts: ForecastAlert[];
};

const sumLinkedReservationExpenses = (reservations: ReservationLike[]) =>
  reservations.reduce(
    (sum, reservation) =>
      sum + Math.max(0, Number(reservation.linkedExpenseAmount) || 0),
    0
  );

const sumPendingReservations = (reservations: ReservationLike[]) =>
  reservations
    .filter(
      (reservation) =>
        !reservation.confirmed &&
        (Number(reservation.linkedExpenseAmount) || 0) <= 0
    )
    .reduce((sum, reservation) => sum + (Number(reservation.amount) || 0), 0);

const sumPaidReservationsWithoutExpense = (reservations: ReservationLike[]) =>
  reservations
    .filter(
      (reservation) =>
        Boolean(reservation.confirmed) &&
        (Number(reservation.linkedExpenseAmount) || 0) <= 0
    )
    .reduce((sum, reservation) => sum + (Number(reservation.amount) || 0), 0);

function createAlert(params: {
  kind: ForecastAlertKind;
  category: string;
  amount: number;
  budget: number;
  forecast: number;
  spent: number;
  reservations: number;
  linkedReservationExpenses: number;
  paidReservations: number;
  pendingReservations: number;
  variableSpent: number;
  projectedVariable: number;
  daysElapsed: number;
  daysLeft: number;
}): ForecastAlert {
  return {
    id: `${params.category}-${params.kind}`,
    severity: params.kind === "missing_budget" ? "warning" : "danger",
    ...params,
  };
}

export function calculateForecast(params: {
  budgets: BudgetCategory[];
  totalDays: number;
  daysElapsed: number;
}): BudgetForecastResult {
  const totalDays = Math.max(1, Number(params.totalDays) || 1);
  const daysElapsed = Math.min(
    totalDays,
    Math.max(0, Number(params.daysElapsed) || 0)
  );
  const elapsedForProjection = Math.max(daysElapsed, 1);
  const daysLeft = Math.max(totalDays - daysElapsed, 1);

  const categories: CategoryForecast[] = [];
  const alerts: ForecastAlert[] = [];

  let totalForecast = 0;
  let totalBudget = 0;

  for (const item of params.budgets) {
    const budget = Number(item.budget) || 0;
    const spent = Number(item.spent) || 0;
    const reservations = Array.isArray(item.reservations)
      ? item.reservations
      : [];

    const linkedReservationExpenses = sumLinkedReservationExpenses(reservations);
    const paidReservations = sumPaidReservationsWithoutExpense(reservations);
    const pendingReservations = sumPendingReservations(reservations);
    const reservationTotal =
      linkedReservationExpenses + paidReservations + pendingReservations;
    const variableSpent =
      item.type === "fixed"
        ? 0
        : Math.max(0, spent - linkedReservationExpenses);

    let fixedPart = 0;
    let variablePart = 0;
    let projectedVariable = 0;
    let forecast = 0;
    let dailyAllowance: number | undefined;

    if (item.type === "fixed") {
      forecast = spent + paidReservations + pendingReservations;
      fixedPart = forecast;
    } else {
      fixedPart = reservationTotal;
      variablePart = Math.max(0, budget - fixedPart);
      projectedVariable =
        variableSpent > 0
          ? (variableSpent / elapsedForProjection) * totalDays
          : variablePart;
      forecast =
        fixedPart > 0 || variableSpent > 0
          ? fixedPart + projectedVariable
          : budget;

      const variableRemaining = variablePart - variableSpent;
      if (variableRemaining > 0) {
        dailyAllowance = variableRemaining / daysLeft;
      }
    }

    if (budget > 0 && forecast === 0) {
      forecast = budget;
    }

    const overForecast = Math.max(0, forecast - budget);
    const alert = overForecast > 0;
    const planned =
      pendingReservations > 0 ? pendingReservations : Number(item.planned) || 0;

    const baseAlert = {
      category: item.category,
      budget,
      forecast,
      spent,
      reservations: reservationTotal,
      linkedReservationExpenses,
      paidReservations,
      pendingReservations,
      variableSpent,
      projectedVariable,
      daysElapsed,
      daysLeft,
    };

    if (budget === 0 && forecast > 0) {
      alerts.push(
        createAlert({
          ...baseAlert,
          kind: "missing_budget",
          amount: forecast,
        })
      );
    } else if (item.type !== "variable" && reservationTotal > budget) {
      alerts.push(
        createAlert({
          ...baseAlert,
          kind: "reservations_over_budget",
          amount: Math.max(reservationTotal, forecast) - budget,
        })
      );
    } else if (item.type === "fixed" && forecast > budget) {
      alerts.push(
        createAlert({
          ...baseAlert,
          kind: "fixed_spent_over_budget",
          amount: forecast - budget,
        })
      );
    } else if (item.type === "variable" && forecast > budget) {
      alerts.push(
        createAlert({
          ...baseAlert,
          kind: "variable_pace_over_budget",
          amount: forecast - budget,
        })
      );
    } else if (item.type === "mixed" && forecast > budget) {
      alerts.push(
        createAlert({
          ...baseAlert,
          kind: "mixed_pace_over_budget",
          amount: forecast - budget,
        })
      );
    }

    categories.push({
      category: item.category,
      budget,
      spent,
      planned,
      fixedPart,
      variablePart,
      forecast,
      overForecast,
      alert,
      paidReservations,
      pendingReservations,
      linkedReservationExpenses,
      variableSpent,
      projectedVariable,
      dailyAllowance,
    });

    totalBudget += budget;
    totalForecast += forecast;
  }

  return {
    categories,
    totalForecast,
    totalBudget,
    alerts,
  };
}
