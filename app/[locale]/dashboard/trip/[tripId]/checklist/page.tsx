"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect, useState } from "react";
import NavBar from "@/components/NavBar";
import { useParams } from "next/navigation";
import { Plus, ChevronDown, ChevronUp } from "lucide-react";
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

interface ChecklistItem {
  id?: number;
  category: string;
  task: string;
  notes: string;
  done: boolean;
  expanded?: boolean;
}

export default function ChecklistPage() {
  const params = useParams();
  const tripIdParam = params?.tripId;
  const tripId = Array.isArray(tripIdParam) ? tripIdParam[0] : tripIdParam;
const locale = params?.locale || "en"; // ðŸ”¹ fallback

  const [rows, setRows] = useState<ChecklistItem[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [editItem, setEditItem] = useState<ChecklistItem | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
   const [showAddModal, setShowAddModal] = useState(false);
  const [newItem, setNewItem] = useState<ChecklistItem>({
    category: budgetCategories[0] || "Others",
    task: "",
    notes: "",
    done: false,
  });

  // ðŸŸ¢ Cargar categorÃ­as desde Budget
  useEffect(() => {
    async function fetchBudgetCategories() {
      try {
        const res = await fetch(`/api/budget?tripId=${tripId}`);
        const data = await res.json();
        const cats = Array.from(
  new Set(data.map((b: any) => String(b.category)).filter(Boolean))
) as string[];
setBudgetCategories(cats);
        
      } catch (err) {
        console.error("Error loading budget categories:", err);
      }
    }
    fetchBudgetCategories();
  }, [tripId]);

  // ðŸŸ¢ Cargar checklist
  useEffect(() => {
    async function fetchChecklist() {
      try {
        const res = await fetch(`/api/checklist?tripId=${tripId}`);
        const data = await res.json();

        // Ajustar categorÃ­as a las del Budget
        const adjusted = data.map((item: any) => {
          const matchCat =
            budgetCategories.find(
              (b) =>
                b.toLowerCase().includes(item.category.toLowerCase()) ||
                item.category.toLowerCase().includes(b.toLowerCase())
            ) || "Others";
          return { ...item, category: matchCat, expanded: false };
        });

        setRows(adjusted);
      } catch (err) {
        console.error("Error loading checklist:", err);
      } finally {
        setLoading(false);
      }
    }
    if (budgetCategories.length > 0) fetchChecklist();
  }, [tripId, budgetCategories]);

  // ðŸ”¹ Filtrar por categorÃ­a (solo las que tengan items)
  const filteredCategories = Array.from(
    new Set(rows.map((r) => r.category).filter(Boolean))
  ).filter((cat) =>
    rows.some((r) => r.category === cat && (r.task || r.notes))
  );

  const filteredRows =
    categoryFilter === "All"
      ? rows
      : rows.filter((r) => r.category === categoryFilter);

  // ðŸŸ  Guardar checklist
  const saveChecklist = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: Number(tripId), checklist: rows }),
      });
      if (res.ok) showToast({ title: "Checklist saved", variant: "success" });
      else showToast({ title: "Error saving checklist", variant: "error" });
    } catch {
      showToast({ title: "Network or server error", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  // ðŸŸ¡ AÃ±adir item
  const addRow = () => {
    const firstCategory = budgetCategories[0] || "Others";
    setRows((prev) => [
      ...prev,
      {
        category: firstCategory,
        task: "",
        notes: "",
        done: false,
        expanded: true,
      },
    ]);
  };

  // ðŸŸ£ Actualizar item editado
   const handleEditSave = () => {
    if (!editItem) return;
    setRows((prev) =>
      prev.map((x, i) =>
        i === prev.findIndex((r) => r.id === editItem.id || r === editItem)
          ? { ...editItem }
          : x
      )
    );
    setShowEditModal(false);
  };
    const deleteItem = async (index: number) => {
    const confirmDelete = await confirmAction({
      title: "Delete item",
      description: "Are you sure you want to delete this item?",
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      variant: "danger",
    });
    if (!confirmDelete) return;

    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  if (loading)
    return (
  
      <><SessionProvider>
        <NavBar tripId={tripId} />
       <main className="min-h-screen bg-zinc-50 px-6 pt-28 text-center">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">Loading trip information...</p>
        </main>
        </SessionProvider>
      </>
    );

  return (
    <>
    <SessionProvider>
      <NavBar tripId={tripId} />
      <main className="space-y-10 bg-zinc-50 p-8 pt-20">
        <h1 className="text-3xl font-bold text-center">ðŸ§¾ Travel Checklist</h1>
        <p className="text-center text-gray-700 text-lg max-w-2xl mx-auto mt-4 mb-8 leading-relaxed">
           Donâ€™t leave anything behind. Create your packing list, check off whatâ€™s ready, and travel knowing you have everything you need.
        </p>

        {/* Filtro por categorÃ­a */}
        <div className="flex flex-wrap gap-3 justify-center mb-6">
          {["All", ...filteredCategories].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-4 py-2 rounded-full border text-sm transition ${
                categoryFilter === cat
                  ? "bg-[#000000] text-white border-[#000000]"
                  : "bg-white border-gray-300 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* BotÃ³n para aÃ±adir item */}
        <div className="flex justify-center mt-4">
  <Button
    onClick={() => setShowAddModal(true)}
    className="bg-[#000000] text-white hover:bg-[#e5e5e5]"
  >
    <Plus className="mr-2 h-4 w-4" /> Add Item
  </Button>
</div>

        {/* Checklist */}
        <section className="space-y-8 mt-8">
          {filteredCategories.map((cat) => {
            const items = filteredRows.filter((r) => r.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat} className="space-y-3">
                <h2 className="text-xl font-semibold mb-3 text-[#000000]">{cat}</h2>
                {items.map((item, idx) => {
                  const globalIndex = rows.findIndex((r) => r === item);
                  return (
                    <div
                      key={globalIndex}
                      className="bg-white rounded-xl shadow-md p-4 hover:shadow-lg transition relative"
                    >
                      <div className="flex items-center gap-4">
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x, j) =>
                                j === globalIndex
                                  ? { ...x, done: e.target.checked }
                                  : x
                              )
                            )
                          }
                          className="w-5 h-5 accent-[#000000]"
                        />
                        <div className="flex flex-col gap-1">
                          <p className="font-bold text-lg">
                            {item.task || "No Task"}
                          </p>
                          
                        </div>
                      </div>
<button
                    onClick={() => deleteItem(globalIndex)}
                    className="absolute top-3 right-3.5 text-red-500 hover:text-red-700 transition opacity-80 group-hover:opacity-100"
                    title="Delete Item"
                  >
                    âœ•
                  </button>
                  <div
  className={`absolute top-3.5 right-10 transition-all duration-300 ${
    item.expanded ? "bottom-20" : "bottom-3"
  }`}
>
                      <button
                        onClick={() =>
                          setRows((prev) =>
                            prev.map((x, j) =>
                              j === globalIndex
                                ? { ...x, expanded: !x.expanded }
                                : x
                            )
                          )
                        }
                        className="text-gray-400 hover:text-gray-700 transition"
                      >
                        {item.expanded ? (
                          <ChevronUp size={20} />
                        ) : (
                          <ChevronDown size={20} />
                        )}
                      </button>
</div>
                      {item.expanded && (
                        <div className="mt-3 break-words text-sm space-y-1">
                          
                          <p>
                                  <strong>Notes:</strong> {item.notes || "-"}
                                </p>
                          <div className="mt-3">
                          <Button
                            onClick={() => {
                              setEditItem(item);
                              setShowEditModal(true);
                            }}
                           className="w-full bg-[#000000] text-white hover:bg-[#e5e5e5] transition"
                          >
                            Edit Item
                          </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>

        {/* Guardar */}
        <div className="mt-8">
          <Button
            onClick={saveChecklist}
            disabled={saving}
            className="w-full bg-[#000000] text-white py-3 rounded-xl hover:bg-[#e5e5e5]"
          >
            {saving ? "Saving..." : "Save Checklist"}
          </Button>
        </div>
      </main>

      {/* ðŸ”µ Modal Editar Item */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
          <DialogHeader className="border-b border-zinc-100 pb-4">
            <DialogTitle className="text-2xl font-extrabold text-black">Edit Item</DialogTitle>
          </DialogHeader>
          {editItem && (
            <div className="space-y-3 mt-2">
              <select
                className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
                value={editItem.category}
                onChange={(e) =>
                  setEditItem({ ...editItem, category: e.target.value })
                }
              >
                {budgetCategories.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <label className="text-sm">Task</label>
              <Input
                placeholder="Task"
                className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
                value={editItem.task}
                onChange={(e) =>
                  setEditItem({ ...editItem, task: e.target.value })
                }
              />
              <label className="text-sm">Notes</label>
              <textarea
                className="min-h-28 w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 p-3 outline-none transition focus:border-black focus:bg-white"
                placeholder="Notes"
                value={editItem.notes}
                onChange={(e) =>
                  setEditItem({ ...editItem, notes: e.target.value })
                }
              />
            </div>
          )}
          <DialogFooter className="mt-5 flex justify-center">
            <Button
              onClick={handleEditSave}
        className="w-full rounded-full bg-black py-2.5 font-medium text-white transition hover:bg-zinc-800"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* ðŸ”µ Modal AÃ±adir Nuevo Item */}
<Dialog open={showAddModal} onOpenChange={setShowAddModal}>
  <DialogContent className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-md">
    <DialogHeader className="border-b border-zinc-100 pb-4">
      <DialogTitle className="text-2xl font-extrabold text-black">Add New Item</DialogTitle>
    </DialogHeader>
    <div className="space-y-3 mt-2">
      <select
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        value={newItem.category}
        onChange={(e) =>
          setNewItem({ ...newItem, category: e.target.value })
        }
      >
        {budgetCategories.map((b) => (
          <option key={b} value={b}>
            {b}
          </option>
        ))}
      </select>
<label className="text-sm">Task</label>
      <Input
        placeholder="Task"
        className="h-11 rounded-xl border-zinc-300 bg-zinc-50 focus:border-black focus:bg-white"
        value={newItem.task}
        onChange={(e) => setNewItem({ ...newItem, task: e.target.value })}
      />
      <label className="text-sm">Notes</label>
      <textarea
        className="min-h-28 w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 p-3 outline-none transition focus:border-black focus:bg-white"
        placeholder="Notes"
        value={newItem.notes}
        onChange={(e) => setNewItem({ ...newItem, notes: e.target.value })}
      />
    </div>

    <DialogFooter className="mt-4 flex gap-3">
      <Button
        onClick={() => {
          if (!newItem.task.trim()) {
            showToast({ title: "Please enter a task name.", variant: "warning" });
            return;
          }
          setRows((prev) => [...prev, { ...newItem, expanded: false }]);
          setNewItem({
            category: budgetCategories[0] || "Others",
            task: "",
            notes: "",
            done: false,
          });
          setShowAddModal(false);
        }}
        className="w-full rounded-full bg-black py-2.5 font-medium text-white transition hover:bg-zinc-800"
      >
        Add
      </Button>
     
    </DialogFooter>
  </DialogContent>
</Dialog>
</SessionProvider>
    </>
  );
}
