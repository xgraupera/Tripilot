"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  MapPin,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import NavBar from "@/components/NavBar";
import ItineraryMap, { type ItineraryMapItem } from "@/components/ItineraryMap";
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

type ItineraryItem = ItineraryMapItem & {
  id?: number;
  day: number;
  date: string;
  city: string;
  activity: string;
  notes: string;
};

export default function ItineraryPage() {
  return (
    <SessionProvider>
      <ItineraryContent />
    </SessionProvider>
  );
}

function ItineraryContent() {
  const params = useParams<{ locale: string; tripId: string }>();
  const tripId = params?.tripId;
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = getCopy(locale);

  const [days, setDays] = useState<ItineraryItem[]>([]);
  const [tripName, setTripName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [editDay, setEditDay] = useState<ItineraryItem | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const loadedRef = useRef(false);
  const lastSavedPayloadRef = useRef("");
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    async function fetchItinerary() {
      if (!tripId) return;
      setLoading(true);
      try {
        const [res, tripRes] = await Promise.all([
          fetch(`/api/itinerary?tripId=${tripId}`),
          fetch(`/api/trips/${tripId}`),
        ]);
        const data = await res.json();
        const tripData = tripRes.ok ? await tripRes.json() : {};

        setTripName(typeof tripData.name === "string" ? tripData.name : "");

        const nextDays =
          Array.isArray(data) && data.length > 0
            ? data.map((item: any, index: number) => ({
              id: item.id,
              day: Number(item.day) || index + 1,
              date: item.date ? new Date(item.date).toISOString().split("T")[0] : "",
              city: item.city || "",
              activity: item.activity || "",
              notes: item.notes || "",
            }))
            : [{ day: 1, date: "", city: "", activity: "", notes: "" }];

        lastSavedPayloadRef.current = JSON.stringify(cleanItinerary(nextDays));
        loadedRef.current = true;
        setDays(nextDays);
      } catch (err) {
        console.error("Error loading itinerary:", err);
        showToast({ title: copy.loadError, variant: "error" });
      } finally {
        setLoading(false);
      }
    }

    fetchItinerary();
  }, [copy.loadError, tripId]);

  useEffect(() => {
    if (!tripId || loading || !loadedRef.current) return;

    const cleaned = cleanItinerary(days);
    const payload = JSON.stringify(cleaned);
    if (payload === lastSavedPayloadRef.current) return;

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      setSaving(true);
      try {
        const res = await fetch("/api/itinerary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId, itinerary: cleaned }),
        });

        if (!res.ok) throw new Error("Save failed");
        lastSavedPayloadRef.current = payload;
      } catch (err) {
        console.error(err);
        showToast({ title: copy.saveError, variant: "error" });
      } finally {
        setSaving(false);
      }
    }, 650);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [copy.saveError, days, loading, tripId]);

  const completedDays = useMemo(
    () => days.filter((day) => day.city.trim() || day.activity.trim()).length,
    [days]
  );

  function openEdit(day: ItineraryItem, index: number) {
    setEditDay({ ...day });
    setEditIndex(index);
    setShowEditModal(true);
  }

  function saveEdit() {
    if (editIndex === null || !editDay) return;
    setDays((current) =>
      current.map((item, index) => (index === editIndex ? editDay : item))
    );
    setShowEditModal(false);
    setEditIndex(null);
    setEditDay(null);
  }

  function addDay() {
    const last = days[days.length - 1];
    let nextDate = "";

    if (last?.date) {
      const date = new Date(last.date);
      date.setDate(date.getDate() + 1);
      nextDate = date.toISOString().split("T")[0];
    }

    setDays((current) => [
      ...current,
      {
        day: current.length + 1,
        date: nextDate,
        city: "",
        activity: "",
        notes: "",
      },
    ]);
  }

  function moveDay(index: number, direction: "up" | "down") {
    setDays((current) => {
      const next = [...current];
      const target = direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((day, dayIndex) => ({ ...day, day: dayIndex + 1 }));
    });
  }

  async function deleteDay(index: number) {
    const confirmed = await confirmAction({
      title: copy.deleteTitle,
      description: copy.deleteConfirm,
      confirmLabel: copy.deleteDay,
      cancelLabel: t.dashboardPage.cancel,
      variant: "danger",
    });
    if (!confirmed) return;

    setDays((current) =>
      current.filter((_, itemIndex) => itemIndex !== index).map((day, dayIndex) => ({
        ...day,
        day: dayIndex + 1,
      }))
    );
  }

  async function generateNearbySuggestions() {
    if (!tripId || generating) return;

    const confirmed = await confirmAction({
      title: copy.generateTitle,
      description: copy.generateConfirm,
      confirmLabel: copy.generate,
      cancelLabel: t.dashboardPage.cancel,
    });
    if (!confirmed) return;

    setGenerating(true);
    try {
      const res = await fetch("/api/itinerary/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: Number(tripId), locale }),
      });

      if (!res.ok) throw new Error("Suggestion failed");

      const data = await res.json();
      const nextDays = (Array.isArray(data.itinerary) ? data.itinerary : []).map(
        (item: any, index: number) => ({
          id: item.id,
          day: Number(item.day) || index + 1,
          date: item.date ? new Date(item.date).toISOString().split("T")[0] : "",
          city: item.city || "",
          activity: item.activity || "",
          notes: item.notes || "",
        })
      );

      if (nextDays.length > 0) {
        lastSavedPayloadRef.current = JSON.stringify(cleanItinerary(nextDays));
        loadedRef.current = true;
        setDays(nextDays);
      }

      showToast({ title: copy.generated, variant: "success" });
    } catch (err) {
      console.error(err);
      showToast({ title: copy.generateError, variant: "error" });
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <>
        <NavBar tripId={tripId} />
        <main className="min-h-screen bg-zinc-50 px-6 pt-28 text-center">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">
            {t.loading.tripInfo}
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
            <div className="grid gap-3 sm:grid-cols-[auto_auto_auto] sm:items-center">
              <Button
                onClick={generateNearbySuggestions}
                disabled={generating}
                className="h-11 rounded-full border border-zinc-300 bg-white px-5 text-black hover:border-black hover:bg-white"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                {generating ? copy.generating : copy.generate}
              </Button>
              <Button
                onClick={addDay}
                className="h-11 rounded-full bg-black px-5 text-white hover:bg-zinc-800"
              >
                <Plus className="mr-2 h-4 w-4" />
                {copy.addDay}
              </Button>
              <span className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-500">
                {saving ? copy.saving : copy.autoSaved}
              </span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">{copy.mapTitle}</h2>
                  <p className="text-sm text-zinc-500">{copy.mapHint}</p>
                </div>
                <MapPin className="h-5 w-5 text-black" />
              </div>
              <ItineraryMap items={days} locale={locale} />
            </section>

            <section className="space-y-5">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">{copy.daysTitle}</h2>
                  <p className="text-sm text-zinc-500">
                    {completedDays}/{days.length} {copy.daysWithPlaces}
                  </p>
                </div>
                <CalendarDays className="h-5 w-5 text-black" />
              </div>

              <div className="space-y-3">
                {days.map((day, index) => (
                  <article
                    key={`${day.day}-${index}`}
                    className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black text-sm font-extrabold text-white">
                        {day.day}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-black">
                          {formatItineraryDate(day.date, day.day, locale)}
                        </p>
                        <p className="mt-1 text-sm text-zinc-600">
                          {day.activity || copy.noActivity}
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">
                          {day.city || copy.noPlace}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => moveDay(index, "up")}
                          className="grid h-8 w-8 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:border-black hover:text-black"
                          aria-label={copy.moveUp}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => moveDay(index, "down")}
                          className="grid h-8 w-8 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:border-black hover:text-black"
                          aria-label={copy.moveDown}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteDay(index)}
                          className="grid h-8 w-8 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          aria-label={copy.deleteDay}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {day.notes && (
                      <p className="mt-3 rounded-2xl bg-zinc-50 p-3 text-sm leading-6 text-zinc-600">
                        {day.notes}
                      </p>
                    )}

                    <Button
                      onClick={() => openEdit(day, index)}
                      className="mt-4 h-10 w-full rounded-full bg-black text-sm font-semibold text-white hover:bg-zinc-800"
                    >
                      {copy.editDay}
                    </Button>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </section>
      </main>

      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
          <DialogHeader className="border-b border-zinc-100 pb-4">
            <DialogTitle className="text-2xl font-extrabold text-black">
              {copy.editDay}
            </DialogTitle>
          </DialogHeader>
          {editDay && (
            <div className="mt-2 space-y-3">
              <Field label={copy.date} type="date" value={editDay.date} onChange={(value) => setEditDay({ ...editDay, date: value })} />
              <Field label={copy.place} value={editDay.city} onChange={(value) => setEditDay({ ...editDay, city: value })} />
              <Field label={copy.activity} value={editDay.activity} onChange={(value) => setEditDay({ ...editDay, activity: value })} />
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-zinc-700">
                  {copy.notes}
                </span>
                <textarea
                  value={editDay.notes}
                  onChange={(event) =>
                    setEditDay({ ...editDay, notes: event.target.value })
                  }
                  className="min-h-28 w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 p-3 outline-none transition focus:border-black focus:bg-white"
                />
              </label>
            </div>
          )}
          <DialogFooter className="mt-5">
            <Button
              onClick={saveEdit}
              className="h-11 w-full rounded-full bg-black font-semibold text-white hover:bg-zinc-800"
            >
              {copy.saveChanges}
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
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-zinc-700">
        {label}
      </span>
      <Input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
      />
    </label>
  );
}

function cleanItinerary(days: ItineraryItem[]) {
  return days.map((day) => ({
    day: day.day,
    date: day.date || null,
    city: day.city.trim(),
    activity: day.activity.trim(),
    notes: day.notes.trim(),
  }));
}

function formatItineraryDate(dateStr: string, dayNum: number, locale: string) {
  if (!dateStr) return `${locale === "es" ? "Día" : "Day"} ${dayNum}`;
  const date = new Date(dateStr);
  return `${date.toLocaleDateString(locale === "es" ? "es-ES" : "en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  })} · ${locale === "es" ? "Día" : "Day"} ${dayNum}`;
}

function getCopy(locale: string) {
  if (locale === "es") {
    return {
      title: "Itinerario",
      intro:
        "Planifica cada día con lugares concretos y revisa el mapa para ver si el viaje tiene sentido antes de salir.",
      addDay: "Añadir día",
      generate: "Sugerir sitios cercanos",
      generating: "Generando...",
      generated: "Sugerencias cercanas generadas",
      generateTitle: "Regenerar itinerario",
      generateConfirm:
        "Se sustituirá el plan actual por una propuesta con sitios cercanos agrupados por día.",
      generateError: "No se pudieron generar sugerencias cercanas",
      save: "Guardar itinerario",
      saving: "Guardando...",
      saved: "Itinerario guardado",
      autoSaved: "Guardado automático",
      saveError: "No se pudo guardar el itinerario",
      loadError: "No se pudo cargar el itinerario",
      mapTitle: "Mapa del itinerario",
      mapHint: "Los puntos se generan a partir de ciudad o actividad de cada día.",
      daysTitle: "Plan por días",
      daysWithPlaces: "días con lugares",
      noActivity: "Sin actividad todavía",
      noPlace: "Sin lugar concreto",
      editDay: "Editar día",
      deleteTitle: "Eliminar día",
      deleteConfirm: "¿Seguro que quieres eliminar este día?",
      deleteDay: "Eliminar",
      moveUp: "Mover arriba",
      moveDown: "Mover abajo",
      date: "Fecha",
      place: "Ciudad o lugar",
      activity: "Actividad",
      notes: "Notas",
      saveChanges: "Guardar cambios",
    };
  }

  return {
    title: "Itinerary",
    intro:
      "Plan each day with specific places and review the map to check if the route makes sense before leaving.",
    addDay: "Add day",
    generate: "Suggest nearby places",
    generating: "Generating...",
    generated: "Nearby suggestions generated",
    generateTitle: "Regenerate itinerary",
    generateConfirm:
      "This will replace the current plan with a proposal grouped around nearby places each day.",
    generateError: "Could not generate nearby suggestions",
    save: "Save itinerary",
    saving: "Saving...",
    saved: "Itinerary saved",
    autoSaved: "Autosaved",
    saveError: "Could not save itinerary",
    loadError: "Could not load itinerary",
    mapTitle: "Itinerary map",
    mapHint: "Points are generated from the city or activity for each day.",
    daysTitle: "Day-by-day plan",
    daysWithPlaces: "days with places",
    noActivity: "No activity yet",
    noPlace: "No specific place",
    editDay: "Edit day",
    deleteTitle: "Delete day",
    deleteConfirm: "Are you sure you want to delete this day?",
    deleteDay: "Delete",
    moveUp: "Move up",
    moveDown: "Move down",
    date: "Date",
    place: "City or place",
    activity: "Activity",
    notes: "Notes",
    saveChanges: "Save changes",
  };
}
