"use client";

import { useEffect, useState } from "react";
import NavBar from "@/components/NavBar";
import { PieChart, Pie, Cell, Tooltip, Legend } from "recharts";
import { Plus, X, ChevronDown, ChevronUp } from "lucide-react";
import { useParams } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { confirmAction, showToast } from "@/components/ui/feedback";
import { SessionProvider } from "next-auth/react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import { getCategoryLabel } from "@/lib/tripCategories";
import { trackEvent } from "@/lib/analytics";




interface Expense {
   id?: string;
   tempId?: string; 
   createdAt?: number; 
  date: string;
  place: string;
  category: string;
  description: string;
  amount: number;
  paidBy: string;
  doNotSplit: boolean;
  amountPerTraveler: number;
  reservationId?: number | null;
}

export default function ExpensesPage() {
  const params = useParams();
  const tripIdParam = params?.tripId;
  const tripId = Array.isArray(tripIdParam) ? tripIdParam[0] : tripIdParam;

  const [userId, setUserId] = useState<string>("");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [numTravelers, setNumTravelers] = useState<number>(1);
  const [tripName, setTripName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

    const localeParam = params?.locale;
    const locale = Array.isArray(localeParam) ? localeParam[0] : localeParam || "en";
const t = locale === "es" ? es : en;
  
  const [filter, setFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [newExpense, setNewExpense] = useState<Expense>({
    date: new Date().toISOString().split("T")[0],
    place: "",
    category: "Others",
    description: "",
    amount: 0,
    paidBy: "",
    doNotSplit: false,
    amountPerTraveler: 0,
    reservationId: null,
  });
  // âœï¸ Estados para editar un gasto existente
const [editModalOpen, setEditModalOpen] = useState(false);
const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("addExpense") === "1") setModalOpen(true);
  }, []);


const loadData = async () => {
  try {
    const [tripRes, expRes, budRes] = await Promise.all([
      fetch(`/api/trips/${tripId}`),
      fetch(`/api/expenses?tripId=${tripId}&userId=${userId || "demo"}`),
      fetch(`/api/budget?tripId=${tripId}`),
    ]);

    const tripData = await tripRes.json();
    const expData = await expRes.json();
    const budData = await budRes.json();

    if (tripData?.travelers) setNumTravelers(tripData.travelers);
    if (typeof tripData?.name === "string") setTripName(tripData.name);

    const budgetCats =
      Array.isArray(budData) && budData.length > 0
        ? budData.map((b) => b.category)
        : ["Others"];

    if (!budgetCats.includes("Others")) budgetCats.push("Others");
    setCategories(budgetCats);

    if (Array.isArray(expData)) {
      const formatted = expData.map((e: any) => ({
        ...e,
        id: String(e.id),
        createdAt: new Date(e.createdAt).getTime(),
        doNotSplit: e.doNotSplit || false,
        date: e.date
          ? new Date(e.date).toISOString().split("T")[0]
          : "",
      }));
      setExpenses(formatted);
    } else {
      setExpenses([]);
    }
  } catch (err) {
    console.error("Error loading expenses:", err);
  } finally {
    setLoading(false);
  }
};


  // ðŸŸ¢ Load user (NextAuth)
  useEffect(() => {
    const fetchUser = async () => {
      const res = await fetch("/api/auth/session");
      const data = await res.json();
      if (data?.user?.email) setUserId(data.user.email);
    };
    fetchUser();
  }, []);

  // ðŸŸ¢ Load trip info + expenses + budget
  useEffect(() => {
    const loadData = async () => {
      try {
        const [tripRes, expRes, budRes] = await Promise.all([
          fetch(`/api/trips/${tripId}`),
          fetch(`/api/expenses?tripId=${tripId}&userId=${userId || "demo"}`),
          fetch(`/api/budget?tripId=${tripId}`),
        ]);

        const tripData = await tripRes.json();
        const expData = await expRes.json();
        const budData = await budRes.json();

        if (tripData?.travelers) setNumTravelers(tripData.travelers);
        if (typeof tripData?.name === "string") setTripName(tripData.name);

        const budgetCats =
          Array.isArray(budData) && budData.length > 0
            ? budData.map((b) => b.category)
            : ["Others"];

        if (!budgetCats.includes("Others")) budgetCats.push("Others");
        setCategories(budgetCats);

        if (Array.isArray(expData) && expData.length > 0) {
          const formatted = expData.map((e: any) => ({
            ...e,
            id: String(e.id),
            createdAt: new Date(e.createdAt).getTime(),
            doNotSplit: e.doNotSplit || false,
            date: e.date ? new Date(e.date).toISOString().split("T")[0] : "",
          }));
          setExpenses(formatted);
        } else {
          setExpenses([]);
        }
      } catch (err) {
        console.error("Error loading expenses:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [tripId, userId]);

  // ðŸ§® Recalculate per traveler
  useEffect(() => {
    setExpenses((prev) =>
      prev.map((e) => ({
        ...e,
        amountPerTraveler: e.doNotSplit
          ? e.amount
          : e.amount / (numTravelers || 1),
      }))
    );
  }, [numTravelers]);


const saveSingleExpense = async (expense: Expense) => {
  if (!expense.id) return; // ðŸ‘ˆ CLAVE

  try {
    const res = await fetch("/api/expenses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripId: Number(tripId),
        expense,
      }),
    });

    if (!res.ok) {
      const result = await res.json();
      showToast({ title: t.errors.deleteExpense + result.error, variant: "error" });
    }
  } catch {
    showToast({ title: t.errors.updateExpense, variant: "error" });
  }
};


  const formatExpenseDate = (dateStr: string) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const localeCode = locale === "es" ? "es-ES" : "en-GB";
  return d.toLocaleDateString(localeCode, {
    weekday: "short", // Wed / MiÃ©
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

  // ðŸ’¾ Save
  {/* 
  const saveExpenses = async () => {
    const uniquePaidBy = new Set(
      expenses
        .map((e) => e.paidBy)
        .filter((p) => p && p.toLowerCase() !== "split")
    );
    if (uniquePaidBy.size > numTravelers) {
      void (
        `âŒ Error: More unique "Paid By" names (${uniquePaidBy.size}) than travelers (${numTravelers}).`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: Number(tripId), userId, expenses }),
      });
      const result = await res.json();
      if (res.ok) void ("saved");
      else void (result.error);
    } catch (err) {
      console.error(err);
      void ("network error");
    } finally {
      setSaving(false);
    }
  };

*/}
const saveExpenses = async () => {
  showToast({ title: t.success.expensesSaved, variant: "success" });
  await loadData(); // opcional: re-sync con backend
};





  // âž• Add expense (via modal)
const handleAddExpense = async () => {
  if (!userId) {
    showToast({ title: t.alerts.waitingUser, variant: "info" });
    return;
  }

  const normalizedDate = new Date(newExpense.date)
  .toISOString()
  .split("T")[0];

  const expensePayload = {
  ...newExpense,
  date: normalizedDate,
  amountPerTraveler: newExpense.doNotSplit
    ? newExpense.amount
    : newExpense.amount / (numTravelers || 1),
};

  // 1ï¸âƒ£ crear ID temporal
  const tempId = crypto.randomUUID();

  const optimisticExpense: Expense = {
    ...expensePayload,
    tempId,
  };

  // 2ï¸âƒ£ mostrar inmediatamente
  setExpenses((prev) => [...prev, optimisticExpense]);
  setModalOpen(false);

  try {
    // 3ï¸âƒ£ enviar al backend
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripId: Number(tripId),
        expenses: [expensePayload],
      }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

   const saved = data.expenses[0];

    // 4ï¸âƒ£ reemplazar temp por real
    const normalizedSaved: Expense = {
  ...saved,
  id: String(saved.id),
  createdAt: new Date(saved.createdAt).getTime(),
  date: new Date(saved.date).toISOString().split("T")[0],
};

setExpenses((prev) =>
  prev.map((e) =>
    e.tempId === tempId ? normalizedSaved : e
  )
);
trackEvent("expense_logged", {
  locale,
  trip_id: Number(tripId),
  category: normalizedSaved.category,
  amount_band:
    normalizedSaved.amount < 25
      ? "0-24"
      : normalizedSaved.amount < 100
        ? "25-99"
        : normalizedSaved.amount < 250
          ? "100-249"
          : "250+",
});
  } catch (err) {
    console.error(err);
    showToast({ title: t.errors.saveExpense, variant: "error" });

    // rollback
    setExpenses((prev) => prev.filter((e) => e.tempId !== tempId));
  }

  // reset form
  setNewExpense({
    date: new Date().toISOString().split("T")[0],
    place: "",
    category: "Others",
    description: "",
    amount: 0,
    paidBy: "",
    doNotSplit: false,
    amountPerTraveler: 0,
    reservationId: null,
  });
};





const deleteExpense = async (index: number) => {
  const expenseToDelete = expenses[index];
  if (!expenseToDelete?.id) {
    // si no tiene id, solo eliminar localmente
    setExpenses((prev) => prev.filter((_, i) => i !== index));
    return;
  }

  const confirmed = await confirmAction({
    title: t.expensespage.deleteExpenseTitle,
    description: t.alerts.confirmDelete,
    confirmLabel: t.expensespage.deleteExpense,
    cancelLabel: t.dashboardPage.cancel,
    variant: "danger",
  });
  if (!confirmed) return;

  try {
    // eliminar del backend
    const res = await fetch(`/api/expenses?id=${expenseToDelete.id}`, {
      method: "DELETE",
    });

    const result = await res.json();

    if (!res.ok) {
      showToast({
        title: t.errors.deleteExpense.replace("{{error}}", result.error || ""),
        variant: "error",
      });
      return;
    }

    // eliminar del estado local
    setExpenses((prev) => prev.filter((_, i) => i !== index));

  } catch (err) {
    console.error(err);
    showToast({ title: t.errors.network, variant: "error" });
  }
};


  // ðŸ—“ï¸ Group by date
  const grouped = expenses.reduce((acc, e) => {
    if (!acc[e.date]) acc[e.date] = [];
    acc[e.date].push(e);
    return acc;
  }, {} as Record<string, Expense[]>);

  const filteredExpenses =
    filter === "All"
      ? expenses
      : expenses.filter((e) => e.category === filter);


const sortedExpenses = [...filteredExpenses].sort((a, b) => {
  // fecha primero
  if (a.date !== b.date) {
    return a.date < b.date ? 1 : -1;
  }
  // dentro de la misma fecha â†’ createdAt
  return (b.createdAt || 0) - (a.createdAt || 0);
});


 const groupedFiltered = sortedExpenses.reduce((acc, e) => {
  if (!acc[e.date]) acc[e.date] = [];
  acc[e.date].push(e);
  return acc;
}, {} as Record<string, Expense[]>);


  const colors = [
    "#000000",
    "#e5e5e5",
    "#000000",
    "#EAEAEA",
    "#BF6B63",
    "#F6A89E",
    "#5d6063",
  ];

  const categorySummary = categories
    .map((cat) => {
      const sum = expenses
        .filter((e) => e.category === cat)
        .reduce((s, e) => s + (e.amountPerTraveler || 0), 0);
      return { category: cat, value: sum };
    })
    .filter((c) => c.value > 0);

  const totalByCategory = categorySummary.reduce((s, c) => s + c.value, 0);

  const paidBySummary = Array.from(new Set(expenses.map((e) => e.paidBy)))
    .filter((p) => p)
    .map((p) => ({
      paidBy: p,
      value: expenses
        .filter((e) => e.paidBy === p)
        .reduce((s, e) => s + (e.amountPerTraveler || 0), 0),
    }))
    .filter((p) => p.value > 0);

  const totalByPaid = paidBySummary.reduce((s, c) => s + c.value, 0);

  const usedCategories = Array.from(
  new Set(expenses.map((e) => e.category))
).sort();

  if (loading)
    return (
      <>
      <SessionProvider>
        <NavBar tripId={tripId} />

            <main className="min-h-screen bg-zinc-50 px-6 pt-28 text-center">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">
            {t.loading.tripInfo}</p>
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
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">{tripName || t.hero.headline}</p>
              <h1 className="text-4xl font-extrabold tracking-tight">{t.expensespage.title}</h1>
              <p className="mt-3 max-w-2xl text-lg leading-8 text-zinc-600">
                {t.expensespage.intro}
              </p>
            </div>
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" /> {t.expensespage.addExpense}
            </button>
          </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-3">
  {["All", ...usedCategories].map((cat) => (
    <button
      key={cat}
      onClick={() => setFilter(cat)}
      className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
        filter === cat
          ? "border-black bg-black text-white"
          : "border-zinc-300 bg-white text-zinc-600 hover:border-black"
      }`}
    >
      {cat === "All" ? t.expensespage.all : getCategoryLabel(cat, t)}
    </button>
  ))}
</div>


        {/* Expense Cards by Date */}
        <div className="space-y-8 mt-8">
          {Object.keys(groupedFiltered).length === 0 && (
            <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-6 text-center shadow-sm sm:p-8">
              <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-zinc-100 text-black">
                <Plus className="h-5 w-5" />
              </div>
              <p className="mx-auto max-w-sm text-sm font-medium leading-6 text-zinc-500">
                {t.expensespage.empty}
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                {t.expensespage.addExpense}
              </button>
            </div>
          )}
          {Object.entries(groupedFiltered)
            .sort(([a], [b]) => (a < b ? 1 : -1))
            .map(([date, list]) => {
              const total = list.reduce((s, e) => s + e.amount, 0);
              return (
                <div key={date}>
                 <h3 className="text-xl font-semibold mb-3 text-[#000000]">
  {formatExpenseDate(date)} - {total.toFixed(2)} EUR
</h3>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((e, i) => {
                      const index = expenses.indexOf(e);
                      const isExpanded = expanded === index;
                      return (
                        <div
                          key={index}
                          className="relative rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                        >
                          <div className="flex justify-between items-center">
                            <div>
                              <h4 className="font-bold text-lg">
                                
                                {e.description || t.expensespage.noDescription}
                              </h4>
                              <p>
                                {e.amount} EUR | {getCategoryLabel(e.category, t)}
                              </p>
                            </div>
                            <button
                    onClick={() => deleteExpense(index)}
                    className="absolute right-3 top-3 rounded-full p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                    title="Delete Expense"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  
                            <div
  className={`absolute right-3 transition-all duration-300 ${
    isExpanded ? "bottom-20" : "bottom-3"
  }`}
>
  <button
    onClick={() => setExpanded(isExpanded ? null : index)}
    className="text-gray-400 hover:text-gray-700 transition"
  >
    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
  </button>
</div>
                          </div>

                          
                            {isExpanded && (
                              <div
                                
                                className="mt-3 text-sm space-y-1"
                              >
                                <p>
                                  <strong>{t.expensespage.cityPlace}:</strong> {e.place || "-"}
                                </p>
                                <p>
                                  <strong>{t.expensespage.paidBy}:</strong> {e.paidBy || "-"}
                                </p>
                                <p>
                                  <strong>{t.expensespage.split}:</strong>{" "}
                                  {e.doNotSplit
                                    ? t.expensespage.individual
                                    : t.expensespage.splitYes.replace("{{travelers}}", String(numTravelers))}
                                </p>
                                <p>
                                  <strong>{t.expensespage.amountPerTraveler}:</strong>{" "}
                                  {e.amountPerTraveler.toFixed(2)} EUR
                                </p>
                                {e.reservationId && (
                                  <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                                    {t.expensespage.linkedReservation}
                                  </span>
                                )}
                                      <div className="pt-3">
        <Button
          onClick={() => {
            setEditingExpense(e);
            setEditModalOpen(true);
          }}
          className="w-full rounded-full bg-black text-white hover:bg-zinc-800"
        >
          {t.expensespage.editExpense}
        </Button>
      </div>
                              </div>
                            )}
                          
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>

        {/* Save Button */}
        <div className="mt-6 flex flex-col gap-4">
          <Button
            onClick={saveExpenses}
            disabled={saving}
            className="h-11 w-full rounded-full bg-black text-white hover:bg-zinc-800"
          >
            {saving ? t.expensespage.saving : t.expensespage.saveExpenses}
          </Button>
        </div>
        </section>

        {/* Modal for Adding Expense */}
<Dialog open={modalOpen} onOpenChange={setModalOpen}>
  <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
    <DialogHeader className="border-b border-zinc-100 pb-4">
      <DialogTitle className="text-2xl font-extrabold text-black">
        {t.expensespage.addExpenseTitle}
      </DialogTitle>
      
    </DialogHeader>

    <div className="space-y-3 mt-2">
      <select
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        value={newExpense.category}
        onChange={(e) =>
          setNewExpense({ ...newExpense, category: e.target.value })
        }
      >
        {categories.map((c) => (
          <option key={c} value={c}>{getCategoryLabel(c, t)}</option>
        ))}
      </select>
      <div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.description}</label>
      <Input
        placeholder={t.expensespage.description}
        value={newExpense.description}
        onChange={(e) =>
          setNewExpense({ ...newExpense, description: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
      </div>
      <div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.amount} (EUR)</label>
      <Input
        type="number"
        placeholder={`${t.expensespage.amount} (EUR)`}
        value={newExpense.amount || ""}
        onChange={(e) =>
          setNewExpense({
            ...newExpense,
            amount: Number(e.target.value) || 0,
          })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
      </div>
      <div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.expenseDate}</label>
      <Input
        type="date"
        value={newExpense.date}
        onChange={(e) =>
          setNewExpense({ ...newExpense, date: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
      </div>
      <div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.cityPlace}</label>
      <Input
        placeholder="City / Place"
        value={newExpense.place}
        onChange={(e) =>
          setNewExpense({ ...newExpense, place: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
      </div>
      <div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.paidBy}</label>
      <Input
        placeholder="Paid By"
        value={newExpense.paidBy}
        onChange={(e) =>
          setNewExpense({ ...newExpense, paidBy: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
      </div>
      <label className="flex items-center gap-2 text-sm text-gray-600 pt-1">
        <input
          type="checkbox"
          checked={newExpense.doNotSplit}
          onChange={(e) =>
            setNewExpense({
              ...newExpense,
              doNotSplit: e.target.checked,
            })
          }
          className="accent-[#000000] w-4 h-4"
        />
        {t.expensespage.doNotSplit}
      </label>
    </div>

    <DialogFooter className="mt-5 flex justify-center">
      <Button
        onClick={handleAddExpense}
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
        {t.expensespage.addExpense}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

        {/* Modal for Editing Expense */}
<Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>

  <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
    <DialogHeader className="border-b border-zinc-100 pb-4">
      <DialogTitle className="text-2xl font-extrabold text-black">{t.expensespage.editExpenseTitle}</DialogTitle>
    </DialogHeader>
    {editingExpense && (
      <div className="space-y-3 mt-2">

<select
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        value={editingExpense.category}
        onChange={(e) =>
            setEditingExpense({
              ...editingExpense,
              category: e.target.value,
            })
          }
      >
        {categories.map((c) => (
            <option key={c} value={c}>{getCategoryLabel(c, t)}</option>
          ))}
      </select>

<div className="flex flex-col space-y-1">

        <label className="text-sm">{t.expensespage.description}</label>
        <Input
          placeholder={t.expensespage.description}
          value={editingExpense.description}
          onChange={(e) =>
            setEditingExpense({
              ...editingExpense,
              description: e.target.value,
            })
          }
          className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        </div>
<div className="flex flex-col space-y-1">

<label className="text-sm">{t.expensespage.amount} (EUR)</label>
        <Input
          type="number"
          placeholder={`${t.expensespage.amount} (EUR)`}
          value={editingExpense.amount}
          onChange={(e) =>
            setEditingExpense({
              ...editingExpense,
              amount: Number(e.target.value) || 0,
            })
          }
          className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        </div>
<div className="flex flex-col space-y-1">
        <label className="text-sm">{t.expensespage.expenseDate}</label>
        <Input
          type="date"
          value={editingExpense.date}
          onChange={(e) =>
            setEditingExpense({ ...editingExpense, date: e.target.value })
          }
          className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        </div>
        <div className="flex flex-col space-y-1">
        <label className="text-sm">{t.expensespage.cityPlace}</label>
                <Input
          placeholder="City / Place"
          value={editingExpense.place}
          onChange={(e) =>
            setEditingExpense({ ...editingExpense, place: e.target.value })
          }
          className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        </div>
        <div className="flex flex-col space-y-1">
        <label className="text-sm">{t.expensespage.paidBy}</label>
        <Input
          placeholder="Paid By"
          value={editingExpense.paidBy}
          onChange={(e) =>
            setEditingExpense({ ...editingExpense, paidBy: e.target.value })
          }
          className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 pt-1">
          <input
            type="checkbox"
            checked={editingExpense.doNotSplit}
            onChange={(e) =>
              setEditingExpense({
                ...editingExpense,
                doNotSplit: e.target.checked,
              })
            }
            className="accent-[#000000] w-4 h-4"
          />
          {t.expensespage.doNotSplit}
        </label>
      </div>
    )}
    <DialogFooter className="mt-5 flex justify-center">
      <Button
        onClick={() => {
          if (!editingExpense) return;
          const tempSet = new Set(
      expenses
        .filter((e) => e.id !== editingExpense.id)
        .map((e) => e.paidBy)
        .filter((p) => p && p.toLowerCase() !== "split")
    );

    if (editingExpense.paidBy && !tempSet.has(editingExpense.paidBy)) {
      tempSet.add(editingExpense.paidBy);
    }

    if (tempSet.size > numTravelers) {
      showToast({
        title: t.expensespage.tooManyPayers.replace(
          "{{travelers}}",
          String(numTravelers)
        ),
        variant: "warning",
      });
      return;
    }
          const updated = expenses.map((exp) =>
            exp.id === editingExpense.id ? { ...editingExpense } : exp
          );
          setExpenses(updated);
          setEditModalOpen(false);
          saveSingleExpense(editingExpense);
        }}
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
        {t.expensespage.saveChanges}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

        {/* Resumen por categorÃ­a */}
        {/*
        <section className="bg-white p-6 rounded-2xl shadow-md text-center">
          <h2 className="text-xl font-bold mb-6">
            Summary by Category
          </h2>
          <div className="flex flex-col items-center">
          <table className="w-full border border-gray-300 text-sm mb-6 text-center">
              <thead className="bg-[#000000] text-white">
                <tr>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Amount (â‚¬)</th>
                </tr>
              </thead>
              <tbody>
                {categorySummary.map((c, i) => (
                  <tr key={i} className="border-t">
                    <td className="py-3">{c.category}</td>
                  <td className="py-3">{c.value.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="font-bold border-t bg-gray-100">
                  <td className="py-3">Total</td>
                  <td className="py-3">{totalByCategory.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          
            <PieChart width={400} height={320}>
              <Pie
                data={categorySummary}
                dataKey="value"
                nameKey="category"
                cx="50%"
                cy="50%"
                outerRadius={100}
               label={({ payload, value }) =>
  `${payload.category}: â‚¬${Number(value || 0).toFixed(2)}`
}

              >
                {categorySummary.map((_, i) => (
                  <Cell key={i} fill={colors[i % colors.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val, name, entry) => {
  const value = Number(val) || 0;
  const percent = totalByCategory > 0 ? ((value / totalByCategory) * 100).toFixed(1) : "0.0";
  return `${entry.payload.category}: â‚¬${value.toFixed(2)} (${percent}%)`;
}}
              />
              <Legend />
            </PieChart>
          </div>
        </section>
*/}
        {/* Resumen por Paid By */}
        {/*
        <section className="bg-white p-6 rounded-2xl shadow-md text-center">
          <h2 className="text-xl font-bold mb-6">
            Summary by Paid By
          </h2>
          <div className="flex flex-col items-center">
            <table className="w-full border border-gray-300 text-sm mb-6 text-center">
              <thead className="bg-[#000000] text-white">
                <tr>
                  <th className="py-2 px-3">Paid By</th>
                  <th className="py-2 px-3">Amount (â‚¬)</th>
                </tr>
              </thead>
              <tbody>
                {paidBySummary.map((p, i) => (
                  <tr key={i} className="border-t">
                    <td className="py-3">{p.paidBy}</td>
                    <td className="py-3">{p.value.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="font-bold border-t bg-gray-100">
                  <td className="py-3">Total</td>
                  <td className="py-3">{totalByPaid.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
            <PieChart width={400} height={320}>
              <Pie
                data={paidBySummary}
                dataKey="value"
                nameKey="paidBy"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={({ payload, value }) => {
  const val = Number(value) || 0;
  return `${payload.paidBy}: â‚¬${val.toFixed(2)}`;
}}
              >
                {paidBySummary.map((_, i) => (
                  <Cell key={i} fill={colors[i % colors.length]} />
                ))}
              </Pie>
              <Tooltip
               formatter={(val, name, entry) => {
  const valueNum = Number(val) || 0;
  const percent = totalByPaid > 0 ? (valueNum / totalByPaid) * 100 : 0;
  return `${entry.payload.paidBy}: â‚¬${valueNum.toFixed(2)} (${percent.toFixed(1)}%)`;
}}
              />
              <Legend />
            </PieChart>
          </div>
        </section>
        */}
      </main>
      </SessionProvider>
    </>
  );
}
