"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect, useState } from "react";
import NavBar from "@/components/NavBar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { confirmAction, showToast } from "@/components/ui/feedback";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, ChevronDown, ChevronUp, X } from "lucide-react";
import { useParams } from "next/navigation";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import { getCategoryLabel } from "@/lib/tripCategories";

interface ReservationItem {
  id?: number | string;
  type: string;
  provider: string;
  bookingDate: string;
startDate: string;
endDate: string;
  cancellationDate?: string;
  amount: number;
  confirmed: boolean;
  link: string;
  category: string;
  expanded?: boolean;
  linkedExpenseIds?: string[];
  linkedExpenseAmount?: number;
}

interface BudgetCategory {
  id: number;
  category: string;
}

interface ExpenseForm {
  date: string;
  category: string;
  description: string;
  place: string;
  amount: number;
  paidBy: string;
  doNotSplit: boolean;
  reservationId?: number | null;
}


const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "-";

  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();

  return `${day}/${month}/${year}`;
};


 {/* S
const predefinedCategories: { type: string; category: string }[] = [
  { type: "Flight 1", category: "Flights" },
  { type: "Hotel 1", category: "Accommodation" },
  { type: "Internal Transport 1", category: "Internal Transport" },
  { type: "Activity 1", category: "Activities" },
  { type: "Insurance", category: "Health" },
  { type: "Visa", category: "Documentation" },
];
 */}
export default function ReservationsPage() {
  const today = new Date().toISOString().split("T")[0];
  const params = useParams();
  const tripIdNum = Number(params?.tripId);
const localeParam = params?.locale;
const locale = Array.isArray(localeParam) ? localeParam[0] : localeParam || "en"; // fallback
const t = locale === "es" ? es : en;
  const [rows, setRows] = useState<ReservationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategory[]>([]);
  const [tripName, setTripName] = useState("");
  const [showReservationForm, setShowReservationForm] = useState(false);
  const [reservationForm, setReservationForm] = useState<ReservationItem>({
  id: undefined,
  type: "",
  provider: "",
  bookingDate: today,
  startDate: "",
  endDate: "",
  cancellationDate: "",
  amount: 0,
  confirmed: false,
  link: "",
  category: "",
});

function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay = 500
): (...args: Parameters<T>) => void {
  let t: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}


  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>({

    date: new Date().toISOString().split("T")[0],
    category: "",
    description: "",
    place: "",
    amount: 0,
    paidBy: "",
    doNotSplit: false,
    reservationId: null,
  });
  const [currentReservation, setCurrentReservation] = useState<ReservationItem | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("All");

const [userId, setUserId] = useState<string>("");
  

  /** Cargar reservas y categorÃ­as */
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [resReservations, resBudget, resTrip] = await Promise.all([
          fetch(`/api/reservations?tripId=${tripIdNum}`),
          fetch(`/api/budget?tripId=${tripIdNum}`),
          fetch(`/api/trips/${tripIdNum}`),
        ]);
        const { reservations } = await resReservations.json();
        const budgetData = await resBudget.json();
        const tripData = resTrip.ok ? await resTrip.json() : {};
        if (typeof tripData?.name === "string") setTripName(tripData.name);

        const fetchUser = async () => {
    const res = await fetch("/api/auth/session");
    const data = await res.json();
    if (data?.user?.email) setUserId(data.user.email);
  };
  fetchUser();
  
        if (Array.isArray(budgetData) && budgetData.length > 0) {
          setBudgetCategories(budgetData);
        } else {
          setBudgetCategories([{ id: 0, category: "Others" }]);
        }

        if (Array.isArray(reservations) && reservations.length > 0) {
          setRows(
            reservations.map((r: any) => ({
              ...r,
              bookingDate: r.bookingDate ? new Date(r.bookingDate).toISOString().split("T")[0] : today,
              startDate: r.startDate
  ? new Date(r.startDate).toISOString().split("T")[0]
  : "",
endDate: r.endDate
  ? new Date(r.endDate).toISOString().split("T")[0]
  : "",
              cancellationDate: r.cancellationDate ? new Date(r.cancellationDate).toISOString().split("T")[0] : "",
              
              category: r.category || "Others",
              type: r.type || "Unknown",
              amount: r.amount || 0,
              confirmed: r.confirmed || false,
              linkedExpenseIds: r.linkedExpenseIds || [],
              linkedExpenseAmount: Number(r.linkedExpenseAmount) || 0,
              expanded: false,
              isPredefined: false,
            }))
          );
        } 
        {/*
              category: r.category || predefinedCategories.find(pc => pc.type === r.type)?.category || "Others",
              */}
         {/* 
        else {
         setRows(
  predefinedCategories.map((pc, index) => ({
    id: `temp-${index}`, // ðŸ”¹ id temporal Ãºnico
    type: pc.type,
    provider: "",
    bookingDate: today,
    startDate: "",
    endDate: "",
    cancellationDate: "",
    amount: 0,
    confirmed: false,
    link: "",
    category: pc.category,
    expanded: false,
    isPredefined: true,
  }))
);
        }   */}
      } catch (err) {
        console.error("Error loading reservations:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [tripIdNum]);

const saveReservationsAuto = debounce(async (updatedRows: ReservationItem[]) => {
  try {
    const cleaned = [...updatedRows]
      .filter(r => typeof r.id === "number")
      .sort((a, b) => Number(a.id) - Number(b.id))
      .map(r => ({
        id: r.id,
        tripId: tripIdNum,
        type: r.type,
        category: r.category,
        provider: r.provider || "",
        bookingDate: r.bookingDate ? new Date(r.bookingDate).toISOString() : null,
        startDate: r.startDate ? new Date(r.startDate).toISOString() : null,
        endDate: r.endDate ? new Date(r.endDate).toISOString() : null,
        cancellationDate: r.cancellationDate
          ? new Date(r.cancellationDate).toISOString()
          : null,
        amount: Number(r.amount) || 0,
        confirmed: r.confirmed || false,
        link: r.link || "",
      }));

    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripId: tripIdNum,
        reservations: cleaned,
        userEmail: userId,
      }),
    });

    await res.json();
  } catch (err) {
    console.error("Error auto-saving reservations:", err);
  }
});


const deleteReservation = async (reservation: ReservationItem) => {
  const confirmed = await confirmAction({
    title: t.reservationspage.deleteTitle,
    description: t.reservationspage.deleteConfirm,
    confirmLabel: t.reservationspage.deleteReservation,
    cancelLabel: t.dashboardPage.cancel,
    variant: "danger",
  });
  if (!confirmed) return;

  // snapshot previo
  const prevRows = rows;

  // optimistic UI
  const updated = prevRows.filter(r => r.id !== reservation.id);
  setRows(updated);

  try {
    if (typeof reservation.id === "number") {
      const res = await fetch("/api/reservations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reservation.id }),
      });
      if (!res.ok) throw new Error("Delete failed");
    }

    // ðŸ”¥ autosave DEL ESTADO ACTUAL (sin el borrado)
    saveReservationsAuto(updated);

  } catch (err) {
    console.error(err);
    showToast({ title: t.reservationspage.deleteError, variant: "error" });
    setRows(prevRows); // rollback
  }
};




  /** Guardar todas las reservas */
const saveReservations = async () => {
  setSaving(true);
  try {
    const cleaned = rows
      .filter(r => typeof r.id === "number") // ðŸ”¥ solo reales
      .map(r => ({
        id: r.id,
        tripId: tripIdNum,
        type: r.type,
        category: r.category,
        provider: r.provider || "",
        bookingDate: r.bookingDate ? new Date(r.bookingDate).toISOString() : null,
        startDate: r.startDate ? new Date(r.startDate).toISOString() : null,
        endDate: r.endDate ? new Date(r.endDate).toISOString() : null,
        cancellationDate: r.cancellationDate ? new Date(r.cancellationDate).toISOString() : null,
        amount: Number(r.amount) || 0,
        confirmed: r.confirmed || false,
        link: r.link || "",
      }));

    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripId: tripIdNum,
        reservations: cleaned,
      }),
    });

    if (!res.ok) throw new Error("Save failed");

    const data = await res.json();

    setRows(prev =>
      prev.map(r => {
        const saved = data.reservations.find((s: any) => s.id === r.id);
        return saved ? { ...saved, expanded: r.expanded } : r;
      })
    );

    showToast({ title: t.reservationspage.saved, variant: "success" });
  } catch (err) {
    console.error(err);
    showToast({ title: t.reservationspage.serverError, variant: "error" });
  } finally {
    setSaving(false);
  }
};




  /** Abrir modal de Expense */
  const openExpenseForm = (reservation: ReservationItem) => {
    setCurrentReservation(reservation);
    setExpenseForm({
      date: reservation.startDate || today,
      category: reservation.category,
      description: reservation.provider || reservation.type,
      place: reservation.link || "",
      amount: reservation.amount || 0,
      paidBy: "",
      doNotSplit: false,
      reservationId:
        typeof reservation.id === "number" ? reservation.id : null,
    });
    setShowExpenseForm(true);
  };

  /** Submit Expense */
  const submitExpense = async () => {
    try {
      const payload = {
  tripId: tripIdNum,
  userId: userId, // ðŸ”¹ aÃ±ade esto
  expenses: [{
    ...expenseForm,
    date: new Date(expenseForm.date).toISOString(),
  }],
};
const res = await fetch("/api/expenses", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

      if (res.ok) {
        const data = await res.json().catch(() => null);
        const savedExpense = data?.expenses?.[0];
        showToast({ title: t.reservationspage.expenseAdded, variant: "success" });
        if (currentReservation?.id) {
          setRows((prev) =>
            prev.map((row) =>
              row.id === currentReservation.id
                ? {
                    ...row,
                    confirmed: true,
                    linkedExpenseIds: savedExpense?.id
                      ? [
                          ...(row.linkedExpenseIds || []),
                          String(savedExpense.id),
                        ]
                      : row.linkedExpenseIds,
                    linkedExpenseAmount:
                      (Number(row.linkedExpenseAmount) || 0) +
                      (Number(savedExpense?.amount) || Number(expenseForm.amount) || 0),
                  }
                : row
            )
          );
        }
        setShowExpenseForm(false);
      } else showToast({ title: t.reservationspage.expenseError, variant: "error" });
    } catch (err) {
      console.error(err);
      showToast({ title: t.reservationspage.expenseError, variant: "error" });
    }
  };

  /** Abrir modal de Add/Edit Reservation */
  const openReservationForm = (reservation?: ReservationItem) => {
  if (reservation) {
    // ðŸ”¹ Clonamos para evitar editar el estado directamente
    setReservationForm({ ...reservation });
  } else {
    setReservationForm({
  id: undefined,
  type: "",
  provider: "",
  bookingDate: today,
  startDate: "",
  endDate: "",
  cancellationDate: "",
  amount: 0,
  confirmed: false,
  link: "",
  category: budgetCategories[0]?.category || "Others", // default
});

  }
  setShowReservationForm(true);
};


  /** Submit Reservation */
const submitReservation = async () => {
  if (!reservationForm.type) {
    showToast({ title: t.reservationspage.descriptionRequired, variant: "warning" });
    return;
  }

  // EDIT
  if (typeof reservationForm.id === "number") {
    const res = await fetch("/api/reservations", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...reservationForm,
        tripId: tripIdNum,
      }),
    });

    const updated = await res.json();

    setRows(prev =>
      prev.map(r => (r.id === updated.id ? { ...updated, expanded: false } : r))
    );

  // CREATE
} else {
  const res = await fetch("/api/reservations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tripId: tripIdNum,
      reservation: reservationForm, // ðŸ”¹ objeto, NO array
    }),
  });

  if (!res.ok) {
    showToast({ title: t.reservationspage.serverError, variant: "error" });
    return;
  }

  const created = await res.json();

  setRows(prev => [...prev, { ...created, expanded: false }]);
}


  setShowReservationForm(false);
  showToast({ title: t.reservationspage.saved, variant: "success" });
};





  if (loading)
    return (
      <>
      <SessionProvider>
       <NavBar tripId={String(tripIdNum)} />
        <main className="min-h-screen bg-zinc-50 px-6 pt-28 text-center">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">
            {t.loading.tripInfo}</p>
        </main>
        </SessionProvider>
      </>
    );

  const categories = Array.from(new Set(rows.map(r => r.category).filter(Boolean)));
  const filteredRows = categoryFilter === "All" ? rows : rows.filter(r => r.category === categoryFilter);

  

  return (
    <>
    <SessionProvider>
      <NavBar tripId={String(tripIdNum)} />
      <main className="min-h-screen bg-zinc-50 px-6 pt-28 pb-16 text-black md:px-10">
        <section className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">{tripName || t.hero.headline}</p>
              <h1 className="text-4xl font-extrabold tracking-tight">{t.reservationspage.title}</h1>
              <p className="mt-3 max-w-2xl text-lg leading-8 text-zinc-600">
                {t.reservationspage.intro}
              </p>
            </div>
            <button
              onClick={() => openReservationForm()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" /> {t.reservationspage.addReservation}
            </button>
          </div>

        {/* Filtro */}
        <div className="flex flex-wrap gap-3">
          {["All", ...categories].map(cat => (
            <button key={cat} onClick={() => setCategoryFilter(cat)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${categoryFilter === cat ? "border-black bg-black text-white" : "border-zinc-300 bg-white text-zinc-600 hover:border-black"}`}>
              {cat === "All" ? t.reservationspage.all : getCategoryLabel(cat, t)}
            </button>
          ))}
        </div>

        {/* Reservas */}
        <section className="space-y-5">
        {filteredRows.length === 0 && (
          <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-zinc-100 text-black">
              <Plus className="h-5 w-5" />
            </div>
            <p className="mx-auto max-w-sm text-sm font-medium leading-6 text-zinc-500">
              {t.reservationspage.empty}
            </p>
            <button
              type="button"
              onClick={() => openReservationForm()}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
            >
              {t.reservationspage.addReservation}
            </button>
          </div>
        )}
        {categories.filter(cat => categoryFilter === "All" || cat === categoryFilter).map(cat => {
          const items = filteredRows.filter(r => r.category === cat);
          return (
            <div key={cat} className="space-y-4">
              <h2 className="text-xl font-bold">{getCategoryLabel(cat, t)}</h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {items.map((r, i) => {
                  
                  return (
                    <div key={r.id} className="relative rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                      <div className="flex items-center gap-4">
                        <input
  type="checkbox"
  className="w-5 h-5 accent-[#000000]"
  checked={r.confirmed}
  onChange={e => {
    const checked = e.target.checked;
    setRows(prev => {
  const updated = prev.map(x =>
    x.id === r.id ? { ...x, confirmed: checked } : x
  );
  saveReservationsAuto(updated);
  return updated;
});
    if (checked) setTimeout(() => openExpenseForm(r), 100);
  }}
/>

                        <div className="flex flex-col gap-1">
                          <p className="font-bold text-lg">{r.type}</p>
                          <p>{t.reservationspage.amount}: {r.amount || 0} EUR</p>
                          <p>{t.reservationspage.from}: {formatDate(r.startDate) || "-"} - {t.reservationspage.to}: {formatDate(r.endDate) || "-"}</p>
                          {Number(r.linkedExpenseAmount) > 0 && (
                            <span className="mt-1 inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                              {t.reservationspage.linkedExpense.replace(
                                "{{amount}}",
                                `${Number(r.linkedExpenseAmount).toFixed(2)} EUR`
                              )}
                            </span>
                          )}
                        </div>
                        <button
                         onClick={() => deleteReservation(r)}
                          className="absolute right-3 top-3 rounded-full p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                        <div
  className={`absolute right-3 transition-all duration-300 ${
    r.expanded ? "bottom-20" : "bottom-3"
  }`}
>
                        <button className="text-gray-400 hover:text-gray-700 transition" onClick={() =>
  setRows(prev =>
    prev.map(x =>
      x.id === r.id ? { ...x, expanded: !x.expanded } : x
    )
  )
}
>
                          {r.expanded ? <ChevronUp /> : <ChevronDown />}
                        </button>
                        </div>
                      </div>
                      
                      {r.expanded && (
                        
                        <div className="mt-3 text-sm space-y-1">
                        {/* 
                          <p>
                                  <strong>Provider:</strong> {r.provider || "-"}
                                </p>
                                <p>
                                  <strong>Booking Link:</strong> {r.link || "-"}
                                </p>
                                */}
                          <div className="mt-3">
                          
        <Button
          onClick={() => openReservationForm(r)}
          className="w-full rounded-full bg-black text-white transition hover:bg-zinc-800"
        >
          {t.reservationspage.editReservation}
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
        </section>

        <div className="flex gap-3 mt-6">
          
          <Button onClick={saveReservations} disabled={saving} className="h-11 flex-1 rounded-full bg-black text-white hover:bg-zinc-800">{saving ? t.reservationspage.saving : t.reservationspage.saveReservations}</Button>
        </div>
        </section>
      </main>

    {/* Modal para aÃ±adir/editar reserva */}
<Dialog open={showReservationForm} onOpenChange={setShowReservationForm}>
  <DialogContent
  className="
    w-[92vw]
    max-w-md
    max-h-[85vh]
    overflow-y-auto
    rounded-3xl
    border border-zinc-200
    bg-white
    p-6
    shadow-[0_24px_80px_rgba(0,0,0,0.18)]
  "
>

<DialogHeader className="mb-4 border-b border-zinc-100 pb-4">
  <DialogTitle className="text-2xl font-extrabold text-black">


        {reservationForm.id ? t.reservationspage.editReservation : t.reservationspage.addReservation}
      </DialogTitle>
          </DialogHeader>

    <div className="space-y-4">
      
      <select
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        value={reservationForm.category}
        onChange={(e) =>
          setReservationForm({ ...reservationForm, category: e.target.value })
        }
      >
        {budgetCategories.map((b) => (
          <option key={b.id} value={b.category}>
            {getCategoryLabel(b.category, t)}
          </option>
        ))}
      </select>
<div className="flex flex-col space-y-1">
      <label className="text-sm">{t.reservationspage.description}</label>
      <Input
        placeholder={t.reservationspage.description}
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        value={reservationForm.type}
        onChange={(e) =>
          setReservationForm({ ...reservationForm, type: e.target.value })
        }
      />
      </div>
<div className="flex flex-col space-y-1">
<label className="text-sm">{t.reservationspage.amount} (EUR)</label>
   <Input
  type="number"
  className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
  placeholder={`${t.reservationspage.amount} (EUR)`}
  value={reservationForm.amount || ""}
  onChange={(e) =>
    setReservationForm({
      ...reservationForm,
      amount: Number(e.target.value) || 0,
    })
  }
/>
</div>
<div className="flex flex-col space-y-1">
      <label className="text-sm">{t.reservationspage.bookingDate}</label>
      <Input
        type="date"
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        value={reservationForm.bookingDate}
        onChange={(e) =>
          setReservationForm({ ...reservationForm, bookingDate: e.target.value })
        }
      />
</div>
  
<div className="flex flex-col space-y-1">
      <label className="text-sm">{t.reservationspage.startDate}</label>
<Input
  type="date"
  className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
  value={reservationForm.startDate}
  onChange={(e) =>
    setReservationForm({ ...reservationForm, startDate: e.target.value })
  }
/>
</div>
<div className="flex flex-col space-y-1">
<label className="text-sm">{t.reservationspage.endDate}</label>
<Input
  type="date"
  className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
  value={reservationForm.endDate}
  onChange={(e) =>
    setReservationForm({ ...reservationForm, endDate: e.target.value })
  }
/>
</div>
{/*
    <label className="text-sm">Cancellation Deadline*</label>
      <Input
        type="date"
        className="rounded-xl"
        value={reservationForm.cancellationDate}
        onChange={(e) =>
          setReservationForm({
            ...reservationForm,
            cancellationDate: e.target.value,
          })
        }
      />
    */}   

{/*
      <label className="text-sm">Provider</label>
      <Input
        placeholder="Provider"
        className="rounded-xl"
        value={reservationForm.provider}
        onChange={(e) =>
          setReservationForm({ ...reservationForm, provider: e.target.value })
        }
      />
 */}
 {/*
      <label className="text-sm ">Booking Link</label>
      <Input
        placeholder="Link"
        className="rounded-xl"
        value={reservationForm.link}
        onChange={(e) =>
          setReservationForm({ ...reservationForm, link: e.target.value })
        }
      />
       */}
       {/*
      <label className="text-sm flex items-center gap-2 text-sm text-gray-600 pt-1">* If the Cancellation Deadline attribute is not empty, a reminder email will be sent on the specified date.</label>
    */}
    </div>
     

    <DialogFooter className="mt-5 flex justify-center">
      <Button
        onClick={submitReservation}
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
        {reservationForm.id ? t.checklistpage.saveChanges : t.reservationspage.addReservation}
      </Button>
     
    </DialogFooter>
  </DialogContent>
</Dialog>
<Dialog open={showExpenseForm} onOpenChange={setShowExpenseForm}>
  <DialogContent
  className="
    w-[92vw]
    max-w-md
    max-h-[85vh]
    overflow-y-auto
    rounded-3xl
    border border-zinc-200
    bg-white
    p-6
    shadow-[0_24px_80px_rgba(0,0,0,0.18)]
  "
>

  <DialogHeader className="mb-4 border-b border-zinc-100 pb-4">
  <DialogTitle className="text-2xl font-extrabold text-black">

        {t.expensespage.addExpenseTitle}
      </DialogTitle>
    </DialogHeader>

    <div className="space-y-4">
      <select
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        value={expenseForm.category}
        onChange={(e) =>
          setExpenseForm({ ...expenseForm, category: e.target.value })
        }
      >
        {budgetCategories.map((b) => (
          <option key={b.id} value={b.category}>
            {getCategoryLabel(b.category, t)}
          </option>
        ))}
      </select>

<div className="flex flex-col space-y-1">
  <label className="text-sm">{t.expensespage.description}</label>
      <Input
        placeholder={t.expensespage.description}
        value={expenseForm.description}
        onChange={(e) =>
          setExpenseForm({ ...expenseForm, description: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
</div>
<div className="flex flex-col space-y-1">
  <label className="text-sm">{t.expensespage.amount} (EUR)</label>
      <Input
        type="number"
        placeholder={`${t.expensespage.amount} (EUR)`}
        value={expenseForm.amount || ""}
        onChange={(e) =>
          setExpenseForm({
            ...expenseForm,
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
        value={expenseForm.date}
        onChange={(e) =>
          setExpenseForm({ ...expenseForm, date: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />

    </div>

<div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.cityPlace}</label>
      <Input
        placeholder="City / Place"
        value={expenseForm.place}
        onChange={(e) =>
          setExpenseForm({ ...expenseForm, place: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
</div>
<div className="flex flex-col space-y-1">
      <label className="text-sm">{t.expensespage.paidBy}</label>
      <Input
        placeholder="Paid By"
        value={expenseForm.paidBy}
        onChange={(e) =>
          setExpenseForm({ ...expenseForm, paidBy: e.target.value })
        }
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />

</div>
      <label className="flex items-center gap-2 text-sm text-gray-600 pt-1">
        <input
          type="checkbox"
          checked={expenseForm.doNotSplit}
          onChange={(e) =>
            setExpenseForm({
              ...expenseForm,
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
        onClick={submitExpense}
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
</SessionProvider>
    </>
  );
}
