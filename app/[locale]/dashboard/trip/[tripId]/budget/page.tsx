"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import NavBar from "@/components/NavBar";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Bot, Plus, ReceiptText, Send, WalletCards, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { confirmAction, showToast } from "@/components/ui/feedback";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

import { calculateForecast } from "@/lib/forecast/budgetForecast";
import BudgetForecastCard from "@/components/BudgetForecastCard";
import { getCategoryLabel } from "@/lib/tripCategories";

interface BudgetItem {
  id?: number;
  category: string;
  budget: number;
  spent: number;
  plannedReservations?: number;
  reservationList?: any[];
  type: "fixed" | "variable" | "mixed";
}

export default function BudgetPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripIdParam = params?.tripId;
  const tripId = Array.isArray(tripIdParam) ? tripIdParam[0] : tripIdParam;
  const tripIdNum = Number(tripId);

  const [budget, setBudget] = useState<BudgetItem[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [newCategoryType, setNewCategoryType] =
  useState<"fixed" | "variable" | "mixed">("mixed");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<string>("All");
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [realTotalSpent, setRealTotalSpent] = useState(0);
  const [tripName, setTripName] = useState("");
  const [tripTiming, setTripTiming] = useState({ totalDays: 1, daysElapsed: 0 });
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<{
    source: "ai" | "fallback";
    riskLevel: "ok" | "watch" | "risk";
    answer: string;
    actions: string[];
  } | null>(null);
  const [forecastAccessRefreshKey, setForecastAccessRefreshKey] = useState(0);
  const confirmedStripeReturn = useRef(false);

  const localeParam = params?.locale;
  const locale = Array.isArray(localeParam) ? localeParam[0] : localeParam || "en";
const t = locale === "es" ? es : en;
  const shouldFocusAi = searchParams?.get("askAi") === "1";

  // 🟢 Cargar budgets + gastos desde API
  useEffect(() => {
    async function loadBudgets() {
      try {
        const [res, tripRes] = await Promise.all([
          fetch(`/api/budget?tripId=${tripIdNum}`),
          fetch(`/api/trips/${tripIdNum}`),
        ]);
        const data = await res.json();
        const tripData = tripRes.ok ? await tripRes.json() : {};
        if (Array.isArray(data)) setBudget(data);
        setRealTotalSpent(Number(tripData.spentSoFar) || 0);
        setTripName(typeof tripData.name === "string" ? tripData.name : "");
        setTripTiming(getTripTiming(tripData));
      } catch (err) {
        console.error("Error loading budgets:", err);
      } finally {
        setLoading(false);
      }
    }
    loadBudgets();
  }, [tripIdNum]);

  useEffect(() => {
    if (shouldFocusAi) {
      setAiQuestion(t.budgetpage.aiDefaultQuestion);
    }
  }, [shouldFocusAi, t.budgetpage.aiDefaultQuestion]);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    const paid = searchParams.get("paid");

    if (
      !tripIdNum ||
      paid !== "1" ||
      !sessionId ||
      confirmedStripeReturn.current
    ) {
      return;
    }

    confirmedStripeReturn.current = true;

    async function confirmTripPayment() {
      try {
        const res = await fetch("/api/pay/trip/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: tripIdNum, sessionId }),
        });

        showToast({
          title: res.ok
            ? locale === "es"
              ? "Forecast desbloqueado"
              : "Forecast unlocked"
            : locale === "es"
              ? "No se pudo confirmar el pago"
              : "Could not confirm payment",
          variant: res.ok ? "success" : "error",
        });

        if (res.ok) {
          setForecastAccessRefreshKey((current) => current + 1);
        }
      } finally {
        router.replace(`/${locale}/dashboard/trip/${tripIdNum}/budget`, {
          scroll: false,
        });
        router.refresh();
      }
    }

    confirmTripPayment();
  }, [locale, router, searchParams, tripIdNum]);

  const hasBudgetCategories = budget.length > 0;
  const totalBudget = budget.reduce((sum, c) => sum + (Number(c.budget) || 0), 0);
  const totalSpent = realTotalSpent;
  const totalOverbudget =
    totalBudget > 0 ? Math.max(0, totalSpent - totalBudget) : 0;


  const saveBudgetAuto = async (updatedBudget: BudgetItem[]) => {
  try {
    await fetch("/api/budget", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tripId: tripIdNum, budgets: updatedBudget }),
    });
  } catch (err) {
    console.error("Error auto-saving budget:", err);
  }
};

  const CATEGORY_TYPE_MAP: Record<string, "fixed" | "mixed" | "variable"> = {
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


const forecast = calculateForecast({
  totalDays: tripTiming.totalDays,
  daysElapsed: tripTiming.daysElapsed,
  budgets: budget.map((b) => ({
    category: b.category,
    budget: b.budget,
    spent: b.spent,
    planned: b.plannedReservations ?? 0,
    reservations: b.reservationList ?? [], 
    type: b.type,
  })),
});





const addCategory = () => {
  if (!newCategory.trim()) return;
  const updated = [
    ...budget,
    {
      category: newCategory.trim(),
      budget: 0,
      spent: 0,
      type: newCategoryType as "fixed" | "variable" | "mixed", // ✅ aquí forzamos TS
    },
  ];
  setBudget(updated);
  saveBudgetAuto(updated);
  setNewCategory("");
};


  const filteredBudget =
  filter === "All"
    ? budget
    : budget.filter((b) => b.category === filter);

    const categories = Array.from(new Set(budget.map((b) => b.category)));


const deleteCategory = (index: number) => {
  const updated = budget.filter((_, i) => i !== index);
  setBudget(updated);
  saveBudgetAuto(updated); // 🟢 guardar inmediatamente
};



const handleDeleteCategory = async (index: number, spent: number, category: string) => {
  if (spent > 0) {
    showToast({ title: t.budgetpage.cannotDelete, variant: "warning" });
    return;
  }
  const confirmDelete = await confirmAction({
    title: t.budgetpage.deleteCategoryTitle,
    description: `${t.budgetpage.confirmDelete} "${category}"?`,
    confirmLabel: t.budgetpage.deleteCategory,
    cancelLabel: t.dashboardPage.cancel,
    variant: "danger",
  });
  if (!confirmDelete) return;

  const updated = budget.filter((_, i) => i !== index);
  setBudget(updated);
  saveBudgetAuto(updated);
  showToast({ title: t.budgetpage.categoryDeleted, variant: "success" });
};

  async function saveBudget() {
    setSaving(true);
    const prepared = budget.map((b) => ({
      ...b,
      overbudget: Math.max(0, (b.spent || 0) - (b.budget || 0)),
      percentage: b.budget ? ((b.spent || 0) / b.budget) * 100 : 0,
    }));

    try {
      const res = await fetch("/api/budget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: tripIdNum, budgets: prepared }),
      });
      if (res.ok) showToast({ title: t.budgetpage.savedOk, variant: "success" });
      else showToast({ title: t.budgetpage.savedError, variant: "error" });
    } catch (err) {
      console.error(err);
      showToast({ title: t.budgetpage.serverError, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function askBudgetAi(questionOverride?: string) {
    const question = (questionOverride || aiQuestion).trim();
    if (!question || aiLoading) return;

    setAiQuestion(question);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/budget-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: tripIdNum,
          question,
          locale: locale === "es" ? "es" : "en",
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        showToast({ title: t.budgetpage.aiError, variant: "error" });
        return;
      }

      setAiResponse(data);
    } catch (err) {
      console.error("Budget AI question error:", err);
      showToast({ title: t.budgetpage.aiError, variant: "error" });
    } finally {
      setAiLoading(false);
    }
  }

  const handleAddCategory = () => {
  if (!newCategory.trim()) return;

  const updated = [
    ...budget,
    {
      category: newCategory.trim(),
      budget: 0,
      spent: 0,
      type: newCategoryType,
    },
  ];

  setBudget(updated);
  saveBudgetAuto(updated);

  setNewCategory("");
  setNewCategoryType("mixed");
  setCategoryModalOpen(false);
};


  if (loading)
    return (
      <>
      <SessionProvider>
        <NavBar tripId={tripId} />
        <main className="min-h-screen bg-zinc-50 px-6 pt-28 text-center">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">
            {t.budgetpage.loading}
          </p>
        </main>
        </SessionProvider>
      </>
    );

  return (
    <>
    <SessionProvider>
      <NavBar tripId={tripId} />
      <main className="min-h-screen bg-zinc-50 px-6 pt-28 pb-16 text-black md:px-10">
        <section className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">
              {tripName || t.hero.headline}
            </p>
            <h1 className="text-4xl font-extrabold tracking-tight">
              {t.budgetpage.title}
            </h1>
            <p className="mt-3 max-w-2xl text-lg leading-8 text-zinc-600">
              {t.budgetpage.intro}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => setCategoryModalOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold text-black transition hover:border-black"
            >
              <Plus className="h-4 w-4" /> {t.budgetpage.addCategory}
            </button>
            <button
              onClick={saveBudget}
              disabled={saving}
              className="inline-flex h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
            >
              {saving ? t.budgetpage.saving : t.budgetpage.save}
            </button>
          </div>
        </div>

        {/* Totales arriba */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <WalletCards className="mb-4 h-5 w-5 text-black" />
            <h3 className="text-sm font-medium text-zinc-500">{t.budgetpage.totalBudget}</h3>
            <p className="mt-1 text-2xl font-extrabold text-black">{totalBudget.toFixed(2)} EUR</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <ReceiptText className="mb-4 h-5 w-5 text-black" />
            <h3 className="text-sm font-medium text-zinc-500">{t.budgetpage.totalSpent}</h3>
            <p className="mt-1 text-2xl font-extrabold text-black">{totalSpent.toFixed(2)} EUR</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <AlertTriangle className={`mb-4 h-5 w-5 ${totalOverbudget > 0 ? "text-red-600" : "text-black"}`} />
            <h3 className="text-sm font-medium text-zinc-500">{t.budgetpage.overbudget}</h3>
            <p className={`mt-1 text-2xl font-extrabold ${totalOverbudget > 0 ? "text-red-600" : "text-black"}`}>{totalOverbudget.toFixed(2)} EUR</p>
          </div>
        </section>

        {!hasBudgetCategories && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <p className="font-bold">{t.budgetpage.noCategoriesTitle}</p>
            <p className="mt-2 text-sm leading-6">
              {t.budgetpage.noCategoriesDescription}
            </p>
          </div>
        )}

<BudgetForecastCard
  forecast={forecast}
  totalBudget={totalBudget}
  tripId={tripIdNum}
  locale={locale === "es" ? "es" : "en"}
  labels={t.budgetpage.forecastCard}
  eyebrow={tripName || t.hero.headline}
  accessRefreshKey={forecastAccessRefreshKey}
/>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">
                <Bot className="h-4 w-4 text-black" />
                {t.budgetpage.aiTitle}
              </p>
              <h2 className="text-2xl font-extrabold text-black">
                {t.budgetpage.aiHeading}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
                {t.budgetpage.aiIntro}
              </p>
            </div>
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-zinc-600">
              {aiResponse?.source === "fallback"
                ? t.budgetpage.aiLocalMode
                : t.budgetpage.aiApiMode}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {t.budgetpage.aiSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => askBudgetAi(suggestion)}
                className="rounded-full border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-semibold text-zinc-700 transition hover:border-black hover:bg-white"
              >
                {suggestion}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              value={aiQuestion}
              onChange={(event) => setAiQuestion(event.target.value)}
              placeholder={t.budgetpage.aiPlaceholder}
              className="h-11 flex-1 rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
            />
            <button
              onClick={() => askBudgetAi()}
              disabled={aiLoading || !aiQuestion.trim()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {aiLoading ? t.budgetpage.aiThinking : t.budgetpage.aiAsk}
            </button>
          </div>

          {aiResponse && (
            <div className="mt-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-black">{t.budgetpage.aiAnswer}</p>
                <span className={aiRiskClass(aiResponse.riskLevel)}>
                  {aiRiskLabel(aiResponse.riskLevel, t)}
                </span>
              </div>
              <p className="text-sm leading-6 text-zinc-700">
                {aiResponse.answer}
              </p>
              {aiResponse.actions.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm leading-6 text-zinc-700">
                  {aiResponse.actions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
 

{/* Category Filter */}
<div className="flex flex-wrap gap-3">
  {["All", ...categories].map((cat) => (
    <button
      key={cat}
      onClick={() => setFilter(cat)}
      className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
        filter === cat
          ? "bg-[#000000] text-white border-[#000000]"
          : "bg-white border-zinc-300 text-zinc-600 hover:border-black"
      }`}
    >
      {cat === "All" ? t.budgetpage.all : getCategoryLabel(cat, t)}
    </button>
  ))}
</div>
        {/* Lista de presupuestos */}
        <section className="grid gap-4 lg:grid-cols-2">
          {filteredBudget.length === 0 && (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm font-medium text-zinc-500 lg:col-span-2">
              {t.budgetpage.empty}
            </div>
          )}
          {filteredBudget.map((item, i) => {
            const over = Math.max(0, (item.spent || 0) - (item.budget || 0));
            const pct = item.budget ? ((item.spent / item.budget) * 100).toFixed(1) : "0";

            return (
              <div
                key={i}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
                  <h2 className="text-lg font-bold text-black">{getCategoryLabel(item.category, t)}</h2> 
                 
                  <button
                    onClick={() => handleDeleteCategory(i, item.spent, item.category)}

                    disabled={item.spent > 0}
                    className={`rounded-md p-1 text-[0px] transition ${
                      item.spent > 0
                        ? "cursor-not-allowed text-zinc-300"
                        : "text-zinc-400 hover:bg-red-50 hover:text-red-600"
                    }`}
                  >
                    <X className="h-4 w-4" />
                  </button>

                  
                </div>
 <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
<p className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600">
  {item.type === "fixed" && t.budgetpage.fixedCost}
  {item.type === "variable" && t.budgetpage.variableCost}
  {item.type === "mixed" && t.budgetpage.mixedCost}
</p>
</div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center mb-3">
                  <div>
                    <label className="text-sm font-medium text-zinc-700">{t.budgetpage.budgetLabel}</label>
                    <input
  type="number"
  min="0"
  step="0.01"
  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
  value={item.budget || ""}
  onChange={(e) => {
  const val = e.target.value;
  if (/^\d*\.?\d*$/.test(val)) {
    setBudget((prev) =>
      prev.map((b, j) =>
        j === i ? { ...b, budget: Number(val) || 0 } : b
      )
    );
  }
}}


  onBlur={(e) => {
  if (e.target.value === "") {
    const updated = budget.map((b, j) => (j === i ? { ...b, budget: 0 } : b));
    setBudget(updated);
    
  }
}}

/>

                  </div>
                  <div>
                    <label className="text-sm font-medium text-zinc-700">{t.budgetpage.spentLabel}</label>
                    <input
                      type="number"
                      readOnly
                      className="mt-1 h-11 w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-100 px-3 text-zinc-600"
                      value={item.spent?.toFixed(2) || "0.00"}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-zinc-700">{t.budgetpage.overbudgetLabel}</label>
                    <input
                      type="number"
                      readOnly
                  
                      className={`mt-1 h-11 w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-100 px-3 ${
                        over > 0 ? "text-red-600" : "text-black"
                      }`}
                      value={over.toFixed(2) || "0.00"}
                    />

                    
      
                  </div>
                </div>

                {/* Barra de progreso */}
                <div className="mt-2">
                  <div className="flex justify-between text-sm  mb-1">
                    <span>{pct}% {t.budgetpage.used}</span>
                    <span>{item.budget ? ((item.budget - item.spent).toFixed(2)) : "0"} EUR {t.budgetpage.left}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-200">
                    <div
                      className={`h-2 rounded-full ${
                        Number(pct) > 100 ? "bg-red-500" : "bg-[#000000]"
                      }`}
                      style={{ width: `${Math.min(Number(pct), 100)}%` }}
                    ></div>
                  </div>
                </div>

                {forecast.categories.find(c => c.category === item.category)?.dailyAllowance && (
  <p className="text-xs text-black mt-2">
    {t.budgetpage.dailyAllowance.replace(
      "{{amount}}",
      `${forecast.categories.find(c => c.category === item.category)?.dailyAllowance?.toFixed(2)} EUR`
    )}
  </p>
)}

              </div>
            );
          })}
        </section>

        {/* Añadir nueva categoría */}
        
        {/* Botón guardar */}
        <div>
          <button
            onClick={saveBudget}
            disabled={saving}
            className="h-11 w-full rounded-full bg-black font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            {saving ? t.budgetpage.saving : t.budgetpage.save}
          </button>
        </div>

        <Dialog open={categoryModalOpen} onOpenChange={setCategoryModalOpen}>
  <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
    <DialogHeader className="border-b border-zinc-100 pb-4">
      <DialogTitle className="text-2xl font-extrabold text-black">
        {t.budgetpage.addCategoryTitle}
      </DialogTitle>
    </DialogHeader>

    <div className="space-y-4 mt-3">
      {/* Category name */}
      <div>
        <label className="text-sm font-medium text-zinc-700">{t.budgetpage.categoryName}</label>
        <Input
          placeholder={t.budgetpage.categoryNamePlaceholder}
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
      </div>

      {/* Category type */}
      <div>
        <label className="mb-1 block text-sm font-medium text-zinc-700">{t.budgetpage.categoryType}</label>
        <select
          value={newCategoryType}
          onChange={(e) =>
            setNewCategoryType(e.target.value as any)
          }
          className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        >
          <option value="fixed">
            {t.budgetpage.fixedOption}
          </option>
          <option value="variable">
            {t.budgetpage.variableOption}
          </option>
          <option value="mixed">
            {t.budgetpage.mixedOption}
          </option>
        </select>
      </div>
    </div>

    <DialogFooter className="mt-6 flex justify-center">
      <Button
        onClick={handleAddCategory}
        className="
    w-full
    bg-black
    text-white
    py-2.5
    rounded-full
    font-medium
    hover:bg-zinc-800
    transition
  "
      >
        {t.budgetpage.addCategory}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>


        </section>
      </main>
      </SessionProvider>
    </>
  );
}

function aiRiskLabel(
  riskLevel: "ok" | "watch" | "risk",
  t: typeof es
) {
  if (riskLevel === "ok") return t.budgetpage.aiRiskOk;
  if (riskLevel === "watch") return t.budgetpage.aiRiskWatch;
  return t.budgetpage.aiRiskRisk;
}

function aiRiskClass(riskLevel: "ok" | "watch" | "risk") {
  const base =
    "rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide";
  if (riskLevel === "ok") return `${base} bg-emerald-50 text-emerald-700`;
  if (riskLevel === "watch") return `${base} bg-amber-50 text-amber-700`;
  return `${base} bg-red-50 text-red-700`;
}

function getTripTiming(trip: any) {
  const fallbackDays = Math.max(1, Number(trip?.durationDays) || 1);
  const start = trip?.startDate ? new Date(trip.startDate) : null;
  const end = trip?.endDate ? new Date(trip.endDate) : null;

  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { totalDays: fallbackDays, daysElapsed: Math.min(1, fallbackDays) };
  }

  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalDays = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / 86_400_000) + 1
  );

  if (today <= start) return { totalDays, daysElapsed: 0 };
  if (today >= end) return { totalDays, daysElapsed: totalDays };

  return {
    totalDays,
    daysElapsed: Math.max(
      1,
      Math.ceil((today.getTime() - start.getTime()) / 86_400_000) + 1
    ),
  };
}
