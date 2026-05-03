"use client";

import { useMemo, useState } from "react";
import { Info, WalletCards } from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

type BudgetCategory = {
  key: string;
  type: "fixed" | "variable" | "mixed";
  group: "main" | "extra";
};

interface Props {
  tripId: number;
  locale?: string;
  defaults?: Record<string, number>;
  onComplete: (totalBudget: number) => void;
}

const BUDGET_CATEGORIES: BudgetCategory[] = [
  { key: "Flights", type: "fixed", group: "main" },
  { key: "Accommodation", type: "mixed", group: "main" },
  { key: "Internal Transport", type: "mixed", group: "main" },
  { key: "Activities", type: "mixed", group: "main" },
  { key: "Meals", type: "variable", group: "main" },
  { key: "Health", type: "fixed", group: "extra" },
  { key: "Documentation", type: "fixed", group: "extra" },
  { key: "Technology/SIM", type: "mixed", group: "extra" },
  { key: "Others", type: "mixed", group: "extra" },
];

export default function BudgetSetupWizard({
  tripId,
  locale = "en",
  defaults,
  onComplete,
}: Props) {
  const t = locale === "es" ? es : en;
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<Record<string, number>>(() =>
    BUDGET_CATEGORIES.reduce(
      (acc, category) => ({
        ...acc,
        [category.key]: defaults?.[category.key] ?? 0,
      }),
      {}
    )
  );

  const total = useMemo(
    () =>
      BUDGET_CATEGORIES.reduce(
        (sum, category) => sum + (Number(values[category.key]) || 0),
        0
      ),
    [values]
  );

  function updateCategory(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: Number(value) || 0 }));
  }

  async function finish() {
    setSaving(true);
    try {
      const res = await fetch("/api/budget/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          categories: BUDGET_CATEGORIES.map((category) => ({
            key: category.key,
            value: values[category.key] || 0,
          })),
        }),
      });

      if (res.ok) onComplete(total);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 px-4 backdrop-blur-sm">
      <section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-zinc-200 bg-[#fafafa] p-6 shadow-2xl">
        
          <div className="mb-6 flex flex-col gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-500">
              {t.tripmainpage.budgetSetupEyebrow}
            </p>
            <h2 className="text-2xl font-extrabold text-black">
              {t.tripmainpage.budgetSetupTitle}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600">
              {t.tripmainpage.budgetSetupIntro}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-bold text-black">
              <Info className="h-4 w-4" />
              {t.tripmainpage.budgetSetupTipsTitle}
            </p>
            <ul className="space-y-2 text-sm leading-6 text-zinc-600">
              <li>{t.tripmainpage.budgetSetupTipAllTravelers}</li>
              <li>{t.tripmainpage.budgetSetupTipReservations}</li>
              <li>{t.tripmainpage.budgetSetupTipExpenses}</li>
              <li>{t.tripmainpage.budgetSetupTipCategories}</li>
            </ul>
          </div>
          <div className="mx-auto w-full max-w-xs rounded-md border border-zinc-200 bg-white p-4 text-center">
    <WalletCards className="mx-auto mb-2 h-5 w-5 text-black" />
    <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
      {t.tripmainpage.budgetSetupTotal}
    </p>
    <p className="text-2xl font-extrabold">{total.toFixed(2)} EUR</p>
  </div>
        </div>

        <BudgetGroup
          title={t.tripmainpage.budgetSetupMain}
          categories={BUDGET_CATEGORIES.filter((c) => c.group === "main")}
          values={values}
          t={t}
          onChange={updateCategory}
        />

        <BudgetGroup
          title={t.tripmainpage.budgetSetupExtra}
          categories={BUDGET_CATEGORIES.filter((c) => c.group === "extra")}
          values={values}
          t={t}
          onChange={updateCategory}
        />

        <button
          onClick={finish}
          disabled={saving}
          className="mt-6 h-11 w-full rounded-full bg-black font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
        >
          {saving
            ? t.tripmainpage.budgetSetupSaving
            : t.tripmainpage.budgetSetupSave}
        </button>
      </section>
    </div>
  );
}

function BudgetGroup({
  title,
  categories,
  values,
  t,
  onChange,
}: {
  title: string;
  categories: BudgetCategory[];
  values: Record<string, number>;
  t: typeof es;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div className="mt-5">
      <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-500">
        {title}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {categories.map((category) => (
          <label
            key={category.key}
            className="rounded-2xl border border-zinc-200 bg-white p-4"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="font-semibold text-black">
                {categoryLabel(category.key, t)}
              </span>
              <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs font-semibold text-zinc-600">
                {category.type === "fixed" && t.budgetpage.fixedCost}
                {category.type === "variable" && t.budgetpage.variableCost}
                {category.type === "mixed" && t.budgetpage.mixedCost}
              </span>
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={values[category.key] || ""}
              onChange={(event) =>
                onChange(category.key, event.target.value)
              }
              className="mt-3 h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
              placeholder="0"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function categoryLabel(key: string, t: typeof es) {
  const labels: Record<string, string> = {
    Flights: t.categories.flights,
    Accommodation: t.categories.accommodation,
    "Internal Transport": t.categories.internal_transport,
    Health: t.categories.health,
    Documentation: t.categories.documentation,
    Activities: t.categories.activities,
    Meals: t.categories.meals,
    "Technology/SIM": t.categories.technology_sim,
    Others: t.categories.others,
  };

  return labels[key] || key;
}
