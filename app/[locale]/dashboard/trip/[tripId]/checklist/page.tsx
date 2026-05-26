"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Circle, Plus, X } from "lucide-react";
import NavBar from "@/components/NavBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { confirmAction, showToast } from "@/components/ui/feedback";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

type ChecklistItem = {
  id?: number;
  category: string;
  task: string;
  notes: string;
  done: boolean;
};

const FALLBACK_CATEGORIES = [
  "Flights",
  "Accommodation",
  "Reservations",
  "Expenses",
  "Documentation",
  "Health",
  "Technology/SIM",
  "Others",
];

export default function ChecklistPage() {
  return (
    <SessionProvider>
      <ChecklistContent />
    </SessionProvider>
  );
}

function ChecklistContent() {
  const params = useParams<{ locale: string; tripId: string }>();
  const tripId = params?.tripId;
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.checklistpage;

  const [rows, setRows] = useState<ChecklistItem[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<string[]>([]);
  const [tripName, setTripName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftItem, setDraftItem] = useState<ChecklistItem>(emptyItem());
  const [modalOpen, setModalOpen] = useState(false);
  const loadedRef = useRef(false);
  const lastSavedPayloadRef = useRef("");
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    async function fetchData() {
      if (!tripId) return;
      setLoading(true);
      try {
        const [checklistRes, budgetRes, tripRes] = await Promise.all([
          fetch(`/api/checklist?tripId=${tripId}`),
          fetch(`/api/budget?tripId=${tripId}`),
          fetch(`/api/trips/${tripId}`),
        ]);

        const tripData = tripRes.ok ? await tripRes.json() : {};
        setTripName(typeof tripData.name === "string" ? tripData.name : "");

        if (budgetRes.ok) {
          const budget = await budgetRes.json();
          setBudgetCategories(
            Array.from(
              new Set(
                (Array.isArray(budget) ? budget : [])
                  .map((item: any) => String(item.category || ""))
                  .filter(Boolean)
              )
            )
          );
        }

        if (checklistRes.ok) {
          const checklist = await checklistRes.json();
          const nextRows = (Array.isArray(checklist) ? checklist : []).map((item: any) => ({
              id: item.id,
              category: item.category || "Others",
              task: item.task || "",
              notes: item.notes || "",
              done: Boolean(item.done),
            }));
          lastSavedPayloadRef.current = JSON.stringify(cleanChecklist(nextRows));
          loadedRef.current = true;
          setRows(nextRows);
        }
      } catch (err) {
        console.error("Error loading checklist:", err);
        showToast({ title: copy.networkError, variant: "error" });
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [copy.networkError, tripId]);

  useEffect(() => {
    if (!tripId || loading || !loadedRef.current) return;

    const cleaned = cleanChecklist(rows);
    const payload = JSON.stringify(cleaned);
    if (payload === lastSavedPayloadRef.current) return;

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      setSaving(true);
      try {
        const res = await fetch("/api/checklist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: Number(tripId), checklist: cleaned }),
        });

        if (!res.ok) throw new Error("Save failed");
        lastSavedPayloadRef.current = payload;
      } catch {
        showToast({ title: copy.networkError, variant: "error" });
      } finally {
        setSaving(false);
      }
    }, 650);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [copy.networkError, loading, rows, tripId]);

  const categories = useMemo(() => {
    const all = [
      ...budgetCategories,
      ...rows.map((item) => item.category),
      ...FALLBACK_CATEGORIES,
    ].filter(Boolean);
    return Array.from(new Set(all));
  }, [budgetCategories, rows]);

  const filterCategories = useMemo(
    () => ["All", ...Array.from(new Set(rows.map((item) => item.category)))],
    [rows]
  );

  const filteredRows =
    categoryFilter === "All"
      ? rows
      : rows.filter((item) => item.category === categoryFilter);

  const doneCount = rows.filter((item) => item.done).length;

  function openAddModal() {
    setEditingIndex(null);
    setDraftItem(emptyItem(categories[0] || "Others"));
    setModalOpen(true);
  }

  function openEditModal(item: ChecklistItem, index: number) {
    setEditingIndex(index);
    setDraftItem({ ...item });
    setModalOpen(true);
  }

  function saveDraftItem() {
    if (!draftItem.task.trim()) {
      showToast({ title: copy.taskRequired, variant: "warning" });
      return;
    }

    if (editingIndex === null) {
      setRows((current) => [...current, { ...draftItem }]);
    } else {
      setRows((current) =>
        current.map((item, index) => (index === editingIndex ? draftItem : item))
      );
    }

    setModalOpen(false);
  }

  async function deleteItem(index: number) {
    const confirmed = await confirmAction({
      title: copy.deleteConfirm,
      description: copy.deleteConfirm,
      confirmLabel: t.budgetpage.deleteCategory,
      cancelLabel: t.dashboardPage.cancel,
      variant: "danger",
    });
    if (!confirmed) return;

    setRows((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  if (loading) {
    return (
      <>
        <NavBar tripId={tripId} />
        <main className="min-h-screen bg-zinc-50 px-6 pt-28 text-center">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">
            {copy.loading}
          </p>
        </main>
      </>
    );
  }

  return (
    <>
      <NavBar tripId={tripId} />
      <main className="min-h-screen bg-zinc-50 px-6 pb-16 pt-28 text-black md:px-10">
        <section className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">
                {tripName || t.hero.headline}
              </p>
              <h1 className="text-4xl font-extrabold tracking-tight">
                {copy.title}
              </h1>
              <p className="mt-3 max-w-2xl text-lg leading-8 text-zinc-600">
                {copy.intro}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-[auto_auto] sm:items-center">
              <Button
                onClick={openAddModal}
                className="h-11 rounded-full bg-black px-5 text-white hover:bg-zinc-800"
              >
                <Plus className="mr-2 h-4 w-4" />
                {copy.addItem}
              </Button>
              <span className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-500">
                {saving ? copy.saving : copy.autoSaved}
              </span>
            </div>
          </div>

          <section className="space-y-5">
            <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-bold">
                  {doneCount}/{rows.length} {locale === "es" ? "listos" : "done"}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {locale === "es"
                    ? "La checklist se adapta a las categorías y recomendaciones del setup."
                    : "The checklist follows the setup categories and recommendations."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {filterCategories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setCategoryFilter(category)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      categoryFilter === category
                        ? "border-black bg-black text-white"
                        : "border-zinc-200 bg-white text-zinc-600 hover:border-black hover:text-black"
                    }`}
                  >
                    {category === "All" ? copy.all : categoryLabel(category, t)}
                  </button>
                ))}
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center shadow-sm">
                <p className="text-sm font-semibold text-zinc-600">
                  {locale === "es"
                    ? "No hay tareas en esta categoría todavía."
                    : "There are no tasks in this category yet."}
                </p>
                <Button
                  onClick={openAddModal}
                  className="mt-4 rounded-full bg-black text-white hover:bg-zinc-800"
                >
                  {copy.addItem}
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {filteredRows.map((item) => {
                  const globalIndex = rows.findIndex((row) => row === item);
                  return (
                    <article
                      key={`${item.task}-${globalIndex}`}
                      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() =>
                            setRows((current) =>
                              current.map((row, index) =>
                                index === globalIndex
                                  ? { ...row, done: !row.done }
                                  : row
                              )
                            )
                          }
                          className="mt-0.5 text-black"
                          aria-label={item.done ? "Done" : "Pending"}
                        >
                          {item.done ? (
                            <CheckCircle2 className="h-6 w-6" />
                          ) : (
                            <Circle className="h-6 w-6" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-lg font-bold ${
                              item.done ? "text-zinc-400 line-through" : "text-black"
                            }`}
                          >
                            {item.task || copy.noTask}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-zinc-500">
                            {categoryLabel(item.category, t)}
                          </p>
                          {item.notes && (
                            <p className="mt-3 rounded-2xl bg-zinc-50 p-3 text-sm leading-6 text-zinc-600">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => deleteItem(globalIndex)}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          aria-label={t.budgetpage.deleteCategory}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <Button
                        onClick={() => openEditModal(item, globalIndex)}
                        className="mt-4 h-10 w-full rounded-full bg-black text-sm font-semibold text-white hover:bg-zinc-800"
                      >
                        {copy.edit}
                      </Button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </section>
      </main>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
          <DialogHeader className="border-b border-zinc-100 pb-4">
            <DialogTitle className="text-2xl font-extrabold text-black">
              {editingIndex === null ? copy.addTitle : copy.editTitle}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-2 space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-700">
                {t.budgetpage.categoryName}
              </span>
              <select
                value={draftItem.category}
                onChange={(event) =>
                  setDraftItem({ ...draftItem, category: event.target.value })
                }
                className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category, t)}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label={copy.task}
              value={draftItem.task}
              placeholder={copy.taskPlaceholder}
              onChange={(value) => setDraftItem({ ...draftItem, task: value })}
            />
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-700">
                {copy.notes}
              </span>
              <textarea
                value={draftItem.notes}
                placeholder={copy.notesPlaceholder}
                onChange={(event) =>
                  setDraftItem({ ...draftItem, notes: event.target.value })
                }
                className="min-h-28 w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 p-3 outline-none transition focus:border-black focus:bg-white"
              />
            </label>
          </div>
          <DialogFooter className="mt-5">
            <Button
              onClick={saveDraftItem}
              className="h-11 w-full rounded-full bg-black font-semibold text-white hover:bg-zinc-800"
            >
              {editingIndex === null ? copy.add : copy.saveChanges}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-zinc-700">
        {label}
      </span>
      <Input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
    </label>
  );
}

function emptyItem(category = "Others"): ChecklistItem {
  return {
    category,
    task: "",
    notes: "",
    done: false,
  };
}

function cleanChecklist(rows: ChecklistItem[]) {
  return rows
    .map((item) => ({
      category: item.category || "Others",
      task: item.task.trim(),
      notes: item.notes.trim(),
      done: Boolean(item.done),
    }))
    .filter((item) => item.task);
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
    Technology: t.categories.technology_sim,
    Others: t.categories.others,
    Reservations: t.reservations,
    Expenses: t.expenses,
  };

  return labels[key] || key;
}
