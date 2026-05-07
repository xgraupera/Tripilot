"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import NavBar from "@/components/NavBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { confirmAction, showToast } from "@/components/ui/feedback";

interface ItineraryItem {
  id?: number;
  day: number;
  date: string;
  city: string;
  activity: string;
  notes: string;
  expanded?: boolean;
}


interface ItineraryFormProps {
  item?: ItineraryItem; // si viene, es editar
  onSave: (item: ItineraryItem) => void;
  onClose: () => void;
}






export default function ItineraryPage() {
  const params = useParams();
  const tripIdParam = params?.tripId;
  const tripId = Array.isArray(tripIdParam) ? tripIdParam[0] : tripIdParam;
  const [days, setDays] = useState<ItineraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editDay, setEditDay] = useState<ItineraryItem | null>(null);
const [showEditModal, setShowEditModal] = useState(false);
const locale = params?.locale || "en"; // 🔹 fallback

const openEditDayModal = (day: ItineraryItem) => {
  setEditDay(day);
  setShowEditModal(true);
};

  // 🔹 Cargar datos del itinerario
  useEffect(() => {
    const fetchItinerary = async () => {
      try {
        const res = await fetch(`/api/itinerary?tripId=${tripId}`);
        const data = await res.json();

        if (Array.isArray(data) && data.length > 0) {
          const formatted = data.map((d: any) => ({
            ...d,
            date: d.date ? new Date(d.date).toISOString().split("T")[0] : "",
            expanded: false,
          }));
          setDays(formatted);
        } else {
          setDays([{ day: 1, date: "", city: "", activity: "", notes: "", expanded: false }]);
        }
      } catch (err) {
        console.error("Error loading itinerary:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchItinerary();
  }, [tripId]);

  const formatItineraryDate = (dateStr: string, dayNum: number) => {
  if (!dateStr) return `Day ${dayNum}`;
  const d = new Date(dateStr);
  const localeCode = locale === "es" ? "es-ES" : "en-GB";
  const formattedDate = d.toLocaleDateString(localeCode, {
    weekday: "short", // Wed
    day: "2-digit",   // 17
    month: "2-digit", // 01
    year: "numeric"   // 2026
  });
  return `${formattedDate} — Day ${dayNum}`;
};


  // ➕ Añadir un nuevo día
  const addDay = () => {
    const last = days[days.length - 1];
    let nextDate = "";

    if (last?.date) {
      const d = new Date(last.date);
      d.setDate(d.getDate() + 1);
      nextDate = d.toISOString().split("T")[0];
    }

    setDays([
      ...days,
      { day: days.length + 1, date: nextDate, city: "", activity: "", notes: "", expanded: false },
    ]);
  };

  // ⬆️⬇️ Mover día
  const moveDay = (index: number, direction: "up" | "down") => {
    const newDays = [...days];
    if (direction === "up" && index > 0) [newDays[index - 1], newDays[index]] = [newDays[index], newDays[index - 1]];
    if (direction === "down" && index < newDays.length - 1) [newDays[index + 1], newDays[index]] = [newDays[index], newDays[index + 1]];
    setDays(newDays.map((d, i) => ({ ...d, day: i + 1 })));
  };

  // 🗑️ Eliminar día


const deleteDay = async (index: number) => {
    const confirmed = await confirmAction({
      title: "Delete day",
      description: "Are you sure you want to delete this day?",
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      variant: "danger",
    });
    if (!confirmed) return;

    const updated = days.filter((_, i) => i !== index).map((d, i) => ({ ...d, day: i + 1 }));
    setDays(updated);
  };

  const formatDate = (dateStr: string) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};


  // 💾 Guardar itinerario
  const saveItinerary = async () => {
    setSaving(true);
    try {
      const cleaned = days.map((d) => ({
        ...d,
        date: d.date || null,
        city: d.city?.trim() || "",
        activity: d.activity?.trim() || "",
        notes: d.notes?.trim() || "",
      }));

      const res = await fetch("/api/itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, itinerary: cleaned }),
      });

      if (res.ok) showToast({ title: "Itinerary saved", variant: "success" });
      else showToast({ title: "Error saving itinerary", variant: "error" });
    } catch (err) {
      console.error(err);
      showToast({ title: "Server error", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <>
      <SessionProvider>
        <NavBar tripId={tripId} />
        <main className="bg-zinc-50 p-8 pt-20 text-center">
          <p className="text-lg text-gray-600">Loading trip information...</p>
        </main>
        </SessionProvider>
      </>
    );

  return (
    <>
    <SessionProvider>
      <NavBar tripId={tripId} />
      <main className="space-y-10 bg-zinc-50 p-8 pt-20">
        <h1 className="text-3xl font-bold mb-4 text-center">🗓️ Trip Itinerary</h1>
        <p className="text-center text-gray-700 text-lg max-w-2xl mx-auto mt-4 mb-8 leading-relaxed">
          Make every day count. Plan your activities, destinations, and personal notes so your trip flows effortlessly.
        </p>

        <section className="space-y-4">
          {days.map((d, i) => (
            <div key={i} className="relative bg-white p-5 rounded-xl shadow-md transition hover:shadow-lg">
              <div className="flex items-start gap-4">
                <div className="flex flex-col gap-1 mt-1">
                  <button onClick={() => moveDay(i, "up")} className="px-2 py-1 bg-gray-300 rounded hover:bg-gray-400">↑</button>
                  <button onClick={() => moveDay(i, "down")} className="px-2 py-1 bg-gray-300 rounded hover:bg-gray-400">↓</button>
                  
                </div>
                <div>
                  <p className="font-bold text-lg">{formatItineraryDate(d.date, d.day)}</p>
                  <p>City/Place: {d.city || "-"}</p>
                  <p>Activity: {d.activity || "-"}</p>
                </div>
                
              </div>
              <button
                    onClick={() => deleteDay(i)}
                    className="absolute top-3 right-4 text-red-500 hover:text-red-700 transition opacity-80 group-hover:opacity-100"
                    title="Delete trip"
                  >
                    ✕
                  </button>

              {/* Expandir notas */}
             

<div
  className={`absolute right-3 transition-all duration-300 ${
    d.expanded ? "bottom-20" : "bottom-3"
  }`}
>
                              
                              <button
                                onClick={() => setDays((prev) => prev.map((x, j) => j === i ? { ...x, expanded: !x.expanded } : x))}
                                className="text-gray-400 hover:text-gray-700 transition"
                              >
                                {d.expanded ? (
                                  <ChevronUp size={20} />
                                ) : (
                                  <ChevronDown size={20} />
                                )}
                              </button>
                            </div>


              {d.expanded && (
                <div className="break-words mt-2 space-y-2">
                                    <p>
                                  <strong>Notes:</strong> {d.notes || "-"}
                                </p>
                                <Button
          onClick={() => openEditDayModal(d)}
          className="w-full bg-[#000000] text-white hover:bg-[#e5e5e5] transition"
        >
          Edit Day
        </Button>
                </div>
                
              )}
            </div>
          ))}
        </section>

        {/* Botones */}
        <div className="mt-6 flex flex-col gap-4">
          <button onClick={addDay} className="w-full bg-[#000000] text-white py-2 rounded-lg hover:bg-[#e5e5e5] transition">+ Add Day</button>
          <button onClick={saveItinerary} disabled={saving} className="w-full bg-[#000000] text-white py-2 rounded-lg hover:bg-[#e5e5e5] transition">
            {saving ? "Saving..." : "Save Itinerary"}
          </button>
        </div>
      </main>
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
  <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
    <DialogHeader className="border-b border-zinc-100 pb-4">
      <DialogTitle className="text-2xl font-extrabold text-black">Edit Day</DialogTitle>
    </DialogHeader>
    {editDay && (
      <div className="space-y-3 mt-2">
        <label className="text-sm font-semibold text-zinc-700">Date</label>
        <Input
          type="date"
          value={editDay.date}
          onChange={(e) =>
            setEditDay({ ...editDay, date: e.target.value })
          }
          className="h-11 w-full rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        <label className="text-sm font-semibold text-zinc-700">City / Place</label>
        <Input
          value={editDay.city}
          onChange={(e) =>
            setEditDay({ ...editDay, city: e.target.value })
          }
          className="h-11 w-full rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        <label className="text-sm font-semibold text-zinc-700">Activity</label>
        <Input
          value={editDay.activity}
          onChange={(e) =>
            setEditDay({ ...editDay, activity: e.target.value })
          }
          className="h-11 w-full rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        />
        <label className="text-sm font-semibold text-zinc-700">Notes</label>
        <textarea
          className="min-h-28 w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 p-3 outline-none transition focus:border-black focus:bg-white"
          value={editDay.notes}
          onChange={(e) =>
            setEditDay({ ...editDay, notes: e.target.value })
          }
        />
      </div>
    )}
    <DialogFooter className="mt-5 flex justify-center">
      <Button
        onClick={() => {
          if (!editDay) return;
          setDays((prev) =>
            prev.map((d) => (d.id === editDay.id ? editDay : d))
          );
          setShowEditModal(false);
        }}
        className="h-11 w-full rounded-full bg-black font-semibold text-white transition hover:bg-zinc-800"
      >
        Save Changes
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
</SessionProvider>
    </>
  );
}
