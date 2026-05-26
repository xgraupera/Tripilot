"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ElementType } from "react";
import Link from "next/link";
import TripsMap from "@/components/TripsMap";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { confirmAction, showToast } from "@/components/ui/feedback";
import { useParams } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";
import {
  CalendarDays,
  Bot,
  CloudSun,
  CheckCircle2,
  Home,
  MapPin,
  Plus,
  ReceiptText,
  Route,
  TicketCheck,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import NavBar from "@/components/NavBar";
import { getTripInitial } from "@/lib/tripCategories";
import { TRIP_NAME_MAX_LENGTH, trimTripName } from "@/lib/tripLimits";
import { calculateForecast } from "@/lib/forecast/budgetForecast";
import { trackEvent } from "@/lib/analytics";

type Trip = {
  id: number;
  name: string;
  origin?: string | null;
  startDate: string;
  endDate: string;
  durationDays: number;
  travelers: number;
  targetBudget?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  hasPaidForecast?: boolean;
};

type WeatherData = {
  main?: { temp?: number; temp_min?: number; temp_max?: number };
  weather?: Array<{ icon: string; description: string }>;
};

type TripStatus = "all" | "current" | "upcoming" | "past" | "risk";

type DashboardSummary = {
  totalBudget: number;
  spentSoFar: number;
  totalForecast: number;
  forecastAlertCount: number;
  pendingReservations: Array<{
    id: number;
    type: string;
    amount: number;
    startDate?: string | null;
  }>;
  recentExpenses: Array<{
    id: string;
    description: string;
    amount: number;
    date: string;
  }>;
};

export default function DashboardPage() {
  const params = useParams<{ locale: string }>();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.dashboardPage;

  const [trips, setTrips] = useState<Trip[]>([]);
  const [form, setForm] = useState({
    name: "",
    origin: "",
    startDate: "",
    endDate: "",
    travelers: "1",
    targetBudget: "",
    latitude: "",
    longitude: "",
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originSuggestions, setOriginSuggestions] = useState<any[]>([]);
  const [showOriginSuggestions, setShowOriginSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<TripStatus>("all");
  const [summaries, setSummaries] = useState<Record<number, DashboardSummary>>({});
  const [weatherData, setWeatherData] = useState<Record<number, WeatherData>>(
    {}
  );

  const typingTimer = useRef<NodeJS.Timeout | null>(null);

  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);

  const groupedTrips = useMemo(() => {
    const current: Trip[] = [];
    const upcoming: Trip[] = [];
    const past: Trip[] = [];

    trips.forEach((trip) => {
      const start = normalizeDate(trip.startDate);
      const end = normalizeDate(trip.endDate);

      if (start <= today && end >= today) current.push(trip);
      else if (start > today) upcoming.push(trip);
      else past.push(trip);
    });

    return {
      current: current.sort(byStartAsc),
      upcoming: upcoming.sort(byStartAsc),
      past: past.sort(byStartDesc),
    };
  }, [trips, today]);

  const filteredTrips = useMemo(() => {
    if (activeFilter === "current") return groupedTrips.current;
    if (activeFilter === "upcoming") return groupedTrips.upcoming;
    if (activeFilter === "past") return groupedTrips.past;
    if (activeFilter === "risk") {
      return trips.filter((trip) => isSummaryAtRisk(summaries[trip.id]));
    }

    return trips;
  }, [activeFilter, groupedTrips, summaries, trips]);

  const filterCounts = useMemo(
    () => ({
      all: trips.length,
      current: groupedTrips.current.length,
      upcoming: groupedTrips.upcoming.length,
      past: groupedTrips.past.length,
      risk: trips.filter((trip) => isSummaryAtRisk(summaries[trip.id])).length,
    }),
    [groupedTrips, summaries, trips]
  );
  const currentTrip = groupedTrips.current[0];
  const showCurrentFocus = Boolean(
    currentTrip && filteredTrips.some((trip) => trip.id === currentTrip.id)
  );

  useEffect(() => {
    fetchTrips();
  }, [locale]);

  async function fetchTrips() {
    setLoading(true);
    try {
      const res = await fetch("/api/trips");
      if (res.ok) {
        const data = (await res.json()) as Trip[];
        const sorted = data.sort(byStartAsc);
        setTrips(sorted);

        sorted.forEach((trip) => {
          if (trip.latitude != null && trip.longitude != null) {
            fetchWeather(trip.latitude, trip.longitude, trip.id);
          }
        });
        loadTripSummaries(sorted);
      }
    } catch (err) {
      console.error("Error fetching trips:", err);
    } finally {
      setLoading(false);
    }
  }

  async function loadTripSummaries(list: Trip[]) {
    try {
      const currentTrip = list.find((trip) => {
        const start = normalizeDate(trip.startDate);
        const end = normalizeDate(trip.endDate);
        return start <= today && end >= today;
      });

      const entries = await Promise.all(
        list.map(async (trip) => {
          const [tripRes, budgetRes] = await Promise.all([
            fetch(`/api/trips/${trip.id}`),
            fetch(`/api/budget?tripId=${trip.id}`),
          ]);
          const tripData = tripRes.ok ? await tripRes.json() : {};
          const budgetData = budgetRes.ok ? await budgetRes.json() : [];
          const timing = getTripForecastTiming(trip, today);
          const forecast = Array.isArray(budgetData)
            ? calculateForecast({
                totalDays: timing.totalDays,
                daysElapsed: timing.daysElapsed,
                budgets: budgetData.map((item: any) => ({
                  category: item.category,
                  budget: Number(item.budget) || 0,
                  spent: Number(item.spent) || 0,
                  planned: Number(item.plannedReservations) || 0,
                  reservations: Array.isArray(item.reservationList)
                    ? item.reservationList
                    : [],
                  type: item.type || "mixed",
                })),
              })
            : null;
          let pendingReservations: DashboardSummary["pendingReservations"] = [];
          let recentExpenses: DashboardSummary["recentExpenses"] = [];

          if (currentTrip?.id === trip.id) {
            const [reservationRes, expenseRes] = await Promise.all([
              fetch(`/api/reservations?tripId=${trip.id}`),
              fetch(`/api/expenses?tripId=${trip.id}`),
            ]);

            if (reservationRes.ok) {
              const reservationData = await reservationRes.json();
              pendingReservations = (reservationData.reservations || [])
                .filter((item: any) => !item.confirmed)
                .slice(0, 3)
                .map((item: any) => ({
                  id: item.id,
                  type: item.type || item.category || "Reservation",
                  amount: Number(item.amount) || 0,
                  startDate: item.startDate,
                }));
            }

            if (expenseRes.ok) {
              const expenses = await expenseRes.json();
              recentExpenses = (Array.isArray(expenses) ? expenses : [])
                .slice(-3)
                .reverse()
                .map((item: any) => ({
                  id: item.id,
                  description: item.description || item.category || "Expense",
                  amount: Number(item.amount) || 0,
                  date: item.date,
                }));
            }
          }

          return [
            trip.id,
            {
              totalBudget:
                Number(tripData.totalBudget) || forecast?.totalBudget || 0,
              spentSoFar: Number(tripData.spentSoFar) || 0,
              totalForecast: forecast?.totalForecast || 0,
              forecastAlertCount: forecast?.alerts.length || 0,
              pendingReservations,
              recentExpenses,
            },
          ] as const;
        })
      );

      setSummaries(Object.fromEntries(entries));
    } catch (err) {
      console.error("Dashboard summaries error:", err);
    }
  }

  async function fetchWeather(lat: number, lon: number, tripId: number) {
    const apiKey = process.env.NEXT_PUBLIC_OPENWEATHER_KEY;
    if (!apiKey) return;

    try {
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&lang=${locale}&appid=${apiKey}`
      );
      if (!res.ok) return;
      const data = await res.json();
      setWeatherData((prev) => ({ ...prev, [tripId]: data }));
    } catch (err) {
      console.error("Error fetching weather:", err);
    }
  }

  function debounce(callback: () => void, delay = 400) {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(callback, delay);
  }

  async function fetchCitySuggestions(
    query: string,
    field: "origin" | "destination" = "destination"
  ) {
    if (!query || query.length < 2) {
      if (field === "origin") {
        setOriginSuggestions([]);
        setShowOriginSuggestions(false);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
      return;
    }

    try {
      const res = await fetch(`/api/cities?q=${encodeURIComponent(query)}`);
      const json = await res.json();
      if (!res.ok || json.error) {
        if (field === "origin") {
          setOriginSuggestions([]);
          setShowOriginSuggestions(false);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
        return;
      }

      if (field === "origin") {
        setOriginSuggestions(json.data || []);
        setShowOriginSuggestions(true);
      } else {
        setSuggestions(json.data || []);
        setShowSuggestions(true);
      }
    } catch (err) {
      console.error("Error fetching cities:", err);
      if (field === "origin") {
        setOriginSuggestions([]);
        setShowOriginSuggestions(false);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }
  }

  function handleOriginCitySelect(city: any) {
    setForm({
      ...form,
      origin: city.name || city.display_name || city.country || "",
    });
    setShowOriginSuggestions(false);
  }

  function handleCitySelect(city: any) {
    setForm({
      ...form,
      name: trimTripName(city.name || city.display_name || city.country || ""),
      latitude: city.latitude,
      longitude: city.longitude,
    });
    setShowSuggestions(false);
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    setError(null);

    if (!form.startDate || !form.endDate) {
      setError(copy.requiredDates);
      return;
    }

    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError(copy.invalidDates);
      return;
    }

    if (looksInvalidPlace(form.origin)) {
      setError(copy.invalidOrigin);
      return;
    }

    if (looksInvalidPlace(form.name) || !hasUsableCoordinates(form)) {
      setError(copy.selectDestinationSuggestion);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          origin: form.origin.trim(),
          startDate: form.startDate,
          endDate: form.endDate,
          travelers: Number(form.travelers || 1),
          targetBudget: form.targetBudget ? Number(form.targetBudget) : null,
          latitude: form.latitude ? parseFloat(form.latitude) : null,
          longitude: form.longitude ? parseFloat(form.longitude) : null,
        }),
      });

      if (res.ok) {
        const createdTrip = await res.json().catch(() => ({}));
        trackEvent("trip_created", {
          locale,
          destination: form.name.trim(),
          travelers: Number(form.travelers || 1),
          duration_days:
            form.startDate && form.endDate
              ? Math.ceil(
                  (new Date(form.endDate).getTime() -
                    new Date(form.startDate).getTime()) /
                    86400000
                ) + 1
              : null,
          has_budget: Boolean(form.targetBudget),
          trip_id: createdTrip?.id ?? null,
        });
        resetForm();
        await fetchTrips();
        setModalOpen(false);
        showToast({ title: copy.tripCreated, variant: "success" });
      } else {
        const err = await res.json().catch(() => ({}));
        setError(`${copy.createError}: ${err?.error || res.statusText}`);
      }
    } catch (err) {
      console.error("Create trip error:", err);
      setError(copy.networkError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const confirmed = await confirmAction({
      title: copy.deleteTrip,
      description: copy.deleteConfirm,
      confirmLabel: copy.deleteTrip,
      cancelLabel: copy.cancel,
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/trips/${id}`, { method: "DELETE" });
      if (res.ok) {
        trackEvent("trip_deleted", { locale, trip_id: id });
        setTrips((prev) => prev.filter((trip) => trip.id !== id));
        showToast({ title: copy.tripDeleted, variant: "success" });
      } else {
        showToast({ title: copy.deleteError, variant: "error" });
      }
    } catch (err) {
      console.error("Delete trip error:", err);
      showToast({ title: copy.deleteError, variant: "error" });
    }
  }

  function resetForm() {
    setForm({
      name: "",
      origin: "",
      startDate: "",
      endDate: "",
      travelers: "1",
      targetBudget: "",
      latitude: "",
      longitude: "",
    });
    setError(null);
    setSuggestions([]);
    setOriginSuggestions([]);
    setShowSuggestions(false);
    setShowOriginSuggestions(false);
  }

  return (
    <SessionProvider>
      <NavBar/>
      <main className="min-h-screen bg-zinc-50 px-6 pb-16 pt-28 text-black md:px-10">
        
        <section className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-[260px_1fr]">
          <DashboardSidebar
            copy={copy}
            t={t}
            locale={locale}
            trips={trips}
            onCreate={() => setModalOpen(true)}
          />

          <div className="overflow-hidden rounded-[24px] border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-100 px-5 py-5 md:px-7">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">
                    {t.hero.headline}
                  </p>
                  <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">
                    {t.dashboard}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500">
                    {copy.intro}
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
                >
                  <Plus className="h-4 w-4" />
                  {copy.createTrip}
                </button>
              </div>
            </div>

            <div className="space-y-8 p-5 md:p-7">
              {loading ? (
                <p className="rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-500">
                  {copy.loadingTrips}
                </p>
              ) : trips.length === 0 ? (
                <PremiumEmptyState
                  title={copy.emptyTitle}
                  text={copy.empty}
                  action={copy.createTrip}
                  onAction={() => setModalOpen(true)}
                />
              ) : (
                <>
                  <DashboardFilterBar
                    copy={copy}
                    active={activeFilter}
                    counts={filterCounts}
                    onChange={setActiveFilter}
                  />

                  {showCurrentFocus && (
                  <div className="grid gap-5 xl:grid-cols-[1fr_1.05fr]">
                    <DashboardFocus
                      copy={copy}
                      trips={groupedTrips.current}
                      locale={locale}
                      weatherData={weatherData}
                      summary={
                        groupedTrips.current[0]
                          ? summaries[groupedTrips.current[0].id]
                          : undefined
                      }
                    />

                    <DashboardMapSection copy={copy} trips={filteredTrips} compact />
                  </div>
                  )}

                  {activeFilter === "all" ? (
                    <>
                      <TripSection
                        title={copy.currentTrips}
                        empty={copy.noCurrentTrips}
                        trips={groupedTrips.current}
                        locale={locale}
                        copy={copy}
                        weatherData={weatherData}
                        today={today}
                        onDelete={handleDelete}
                      />

                      <TripSection
                        title={copy.upcomingTrips}
                        empty={copy.noUpcomingTrips}
                        trips={groupedTrips.upcoming}
                        locale={locale}
                        copy={copy}
                        weatherData={weatherData}
                        today={today}
                        onDelete={handleDelete}
                      />

                      <TripSection
                        title={copy.pastTrips}
                        empty={copy.noPastTrips}
                        trips={groupedTrips.past}
                        locale={locale}
                        copy={copy}
                        weatherData={weatherData}
                        today={today}
                        onDelete={handleDelete}
                      />
                    </>
                  ) : (
                    <TripSection
                      title={filterTitle(activeFilter, copy)}
                      empty={filterEmpty(activeFilter, copy)}
                      trips={filteredTrips}
                      locale={locale}
                      copy={copy}
                      weatherData={weatherData}
                      today={today}
                      onDelete={handleDelete}
                    />
                  )}

                  {!showCurrentFocus && (
                    <DashboardMapSection copy={copy} trips={filteredTrips} />
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        <Dialog
          open={modalOpen}
          onOpenChange={(open) => {
            setModalOpen(open);
            if (!open) resetForm();
          }}
        >
          <DialogContent className="w-[92vw] rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-w-lg">
            <DialogHeader className="border-b border-zinc-100 pb-4">
              <DialogTitle className="text-2xl font-extrabold text-black">
                {copy.createTitle}
              </DialogTitle>
            </DialogHeader>

            <form
              id="create-trip-form"
              onSubmit={handleSubmit}
              className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <label className="relative flex flex-col sm:col-span-2">
                <span className="mb-1 text-sm font-medium">
                  {copy.originLabel}
                </span>
                <input
                  type="text"
                  placeholder={copy.originPlaceholder}
                  value={form.origin}
                  onChange={(e) => {
                    setForm({ ...form, origin: e.target.value });
                    debounce(() =>
                      fetchCitySuggestions(e.target.value, "origin")
                    );
                  }}
                  onFocus={() => form.origin && setShowOriginSuggestions(true)}
                  onBlur={() =>
                    setTimeout(() => setShowOriginSuggestions(false), 150)
                  }
                  required
                  className="h-11 rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
                />
                {showOriginSuggestions && originSuggestions.length > 0 && (
                  <ul className="absolute top-full z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-md border border-zinc-200 bg-white shadow-md">
                    {originSuggestions.map((suggestion, index) => (
                      <li
                        key={`origin-${suggestion.name}-${index}`}
                        onClick={() => handleOriginCitySelect(suggestion)}
                        className="cursor-pointer px-3 py-2 text-sm hover:bg-zinc-100"
                      >
                        {suggestion.name}
                      </li>
                    ))}
                  </ul>
                )}
              </label>

              <label className="relative flex flex-col sm:col-span-2">
                <span className="mb-1 text-sm font-medium">
                  {copy.destination}
                </span>
                <input
                  type="text"
                  placeholder={copy.destinationPlaceholder}
                  value={form.name}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      name: e.target.value.slice(0, TRIP_NAME_MAX_LENGTH),
                      latitude: "",
                      longitude: "",
                    });
                    debounce(() =>
                      fetchCitySuggestions(e.target.value, "destination")
                    );
                  }}
                  maxLength={TRIP_NAME_MAX_LENGTH}
                  onFocus={() => form.name && setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  required
                  className="h-11 rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="absolute top-full z-10 mt-1 max-h-44 w-full overflow-y-auto rounded-md border border-zinc-200 bg-white shadow-md">
                    {suggestions.map((suggestion, index) => (
                      <li
                        key={`${suggestion.name}-${index}`}
                        onClick={() => handleCitySelect(suggestion)}
                        className="cursor-pointer px-3 py-2 text-sm hover:bg-zinc-100"
                      >
                        {suggestion.name}
                      </li>
                    ))}
                  </ul>
                )}
                <span className="mt-1 text-xs font-medium text-zinc-500">
                  {form.name.length}/{TRIP_NAME_MAX_LENGTH}
                </span>
              </label>

              <InputField
                label={copy.travelersLabel}
                type="number"
                value={form.travelers}
                onChange={(value) => setForm({ ...form, travelers: value })}
                min="1"
              />
              <InputField
                label={copy.targetBudgetLabel}
                type="number"
                value={form.targetBudget}
                onChange={(value) => setForm({ ...form, targetBudget: value })}
                min="0"
                step="0.01"
              />
              <InputField
                label={copy.startDate}
                type="date"
                value={form.startDate}
                onChange={(value) => setForm({ ...form, startDate: value })}
              />
              <InputField
                label={copy.endDate}
                type="date"
                value={form.endDate}
                onChange={(value) => setForm({ ...form, endDate: value })}
                min={form.startDate || undefined}
              />
              <InputField
                label={copy.latitude}
                type="number"
                value={form.latitude}
                onChange={(value) => setForm({ ...form, latitude: value })}
                step="any"
              />
              <InputField
                label={copy.longitude}
                type="number"
                value={form.longitude}
                onChange={(value) => setForm({ ...form, longitude: value })}
                step="any"
              />

              {error && (
                <p className="rounded-md bg-red-50 px-3 py-2 text-center text-sm font-medium text-red-700 sm:col-span-2">
                  {error}
                </p>
              )}
            </form>

            <DialogFooter className="pt-2">
              <Button
                type="submit"
                form="create-trip-form"
                disabled={submitting}
                className="h-11 w-full rounded-full bg-black text-white hover:bg-zinc-800"
              >
                {submitting ? copy.creating : copy.createTrip}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </SessionProvider>
  );
}

function DashboardSidebar({
  copy,
  t,
  locale,
  trips,
  onCreate,
}: {
  copy: typeof es.dashboardPage;
  t: typeof es;
  locale: string;
  trips: Trip[];
  onCreate: () => void;
}) {
  const { data: session } = useSession();
  const latestTrips = trips.slice(0, 5);
  const userLabel =
    session?.user?.name ||
    session?.user?.email?.split("@")[0] ||
    copy.profileFallback;
  const initial = userLabel.charAt(0).toUpperCase();

  return (
    <aside className="hidden rounded-[24px] border border-zinc-200 bg-white p-3 shadow-sm sm:p-4 lg:sticky lg:top-8 lg:block lg:h-[calc(100vh-4rem)]">
      <Link
        href={`/${locale}/profile`}
        className="flex items-center gap-3 rounded-2xl bg-zinc-50 p-3 transition hover:bg-zinc-100"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-black text-sm font-bold text-white">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="truncate font-bold">{userLabel}</p>
          <p className="text-xs text-zinc-500">{copy.openProfile}</p>
        </div>
      </Link>

      <button
        onClick={onCreate}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-black px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
      >
        <Plus className="h-4 w-4" />
        {copy.createTrip}
      </button>

      <div className="mt-7 hidden lg:block">
        <p className="mb-3 px-2 text-xs font-bold uppercase tracking-wide text-zinc-400">
          {t.yourTrips}
        </p>
        <div className="space-y-2">
          {latestTrips.length === 0 ? (
            <p className="px-2 text-sm text-zinc-500">{copy.empty}</p>
          ) : (
            latestTrips.map((trip) => (
              <Link
                key={trip.id}
                href={`/${locale}/dashboard/trip/${trip.id}/main`}
                className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-zinc-50"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-black text-xs font-bold text-white">
                  {getTripInitial(trip.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold" style={{ overflowWrap: "anywhere" }}>
                    {trip.name}
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {formatDateRange(trip, locale)}
                  </span>
                </span>
              </Link>
            ))
          )}
        </div>
      </div>

      <nav className="mt-7 hidden space-y-2 lg:block">
        <Link
          href={`/${locale}/dashboard`}
          className="flex items-center gap-3 rounded-xl bg-zinc-100 px-3 py-2 text-sm font-semibold text-black"
        >
          <Home className="h-4 w-4" />
          {t.dashboard}
        </Link>
        <Link
          href={`/${locale}`}
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-600 transition hover:bg-zinc-50 hover:text-black"
        >
          <Route className="h-4 w-4" />
          Tripilot
        </Link>
      </nav>
    </aside>
  );
}

function DashboardFilterBar({
  copy,
  active,
  counts,
  onChange,
}: {
  copy: typeof es.dashboardPage;
  active: TripStatus;
  counts: Record<TripStatus, number>;
  onChange: (filter: TripStatus) => void;
}) {
  const filters: Array<{ key: TripStatus; label: string }> = [
    { key: "all", label: copy.filterAll },
    { key: "current", label: copy.filterCurrent },
    { key: "upcoming", label: copy.filterUpcoming },
    { key: "past", label: copy.filterPast },
    { key: "risk", label: copy.filterRisk },
  ];

  return (
    <div className="flex flex-wrap gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-2">
      {filters.map((filter) => (
        <button
          key={filter.key}
          onClick={() => onChange(filter.key)}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition ${
            active === filter.key
              ? "bg-black text-white"
              : "bg-white text-zinc-600 hover:text-black"
          }`}
        >
          {filter.label}
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              active === filter.key
                ? "bg-white/15 text-white"
                : "bg-zinc-100 text-zinc-500"
            }`}
          >
            {counts[filter.key]}
          </span>
        </button>
      ))}
    </div>
  );
}

function PremiumEmptyState({
  title,
  text,
  action,
  onAction,
}: {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <section className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-black text-white">
        <Route className="h-6 w-6" />
      </div>
      <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-zinc-500">
        {text}
      </p>
      <button
        onClick={onAction}
        className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
      >
        {action}
      </button>
    </section>
  );
}

function DashboardMapSection({
  copy,
  trips,
  compact = false,
}: {
  copy: typeof es.dashboardPage;
  trips: Trip[];
  compact?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{copy.allTripsMap}</h2>
          <p className="text-sm text-zinc-500">{copy.mapHint}</p>
        </div>
        <MapPin className="h-5 w-5 text-black" />
      </div>
      <TripsMap
        trips={trips}
        heightClass={compact ? "h-[420px] xl:h-[460px]" : undefined}
      />
    </section>
  );
}

function DashboardFocus({
  copy,
  trips,
  locale,
  weatherData,
  summary,
}: {
  copy: typeof es.dashboardPage;
  trips: Trip[];
  locale: string;
  weatherData: Record<number, WeatherData>;
  summary?: DashboardSummary;
}) {
  if (trips.length === 0) return null;

  const trip = trips[0];
  const weather = weatherData[trip.id];
  const totalBudget = summary?.totalBudget ?? 0;
  const spent = summary?.spentSoFar ?? 0;
  const remaining = totalBudget - spent;
  const percentage = totalBudget > 0 ? Math.min(100, (spent / totalBudget) * 100) : 0;
  const overBudget = totalBudget > 0 && spent > totalBudget;

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="grid gap-6 p-5">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-zinc-700">
              {copy.importantNow}
            </span>
            <span className="rounded-full border border-zinc-200 px-3 py-1 text-xs font-semibold text-zinc-500">
              {copy.currentTrip}
            </span>
          </div>
          <Link
            href={`/${locale}/dashboard/trip/${trip.id}/main`}
            className="block text-2xl font-extrabold tracking-tight text-black underline-offset-4 hover:underline"
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              overflowWrap: "anywhere",
            }}
          >
            {trip.name}
          </Link>
          <div className="mt-5 grid gap-3 text-sm text-zinc-700 sm:grid-cols-3">
            <InfoPill
              icon={WalletCards}
              text={`${formatCurrency(spent)} / ${formatCurrency(totalBudget)}`}
            />
            <InfoPill
              icon={TicketCheck}
              text={`${summary?.pendingReservations.length ?? 0} ${copy.pendingReservations}`}
            />
            <InfoPill
              icon={CloudSun}
              text={
                weather?.main?.temp !== undefined
                  ? formatCurrentWeather(weather, copy, locale)
                  : copy.weatherUnavailable
              }
            />
          </div>

          <div className="mt-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-zinc-600">
                {copy.budgetPulse}
              </span>
              <span
                className={`font-extrabold ${
                  overBudget ? "text-red-600" : "text-black"
                }`}
              >
                {overBudget ? copy.overBudget : `${formatCurrency(Math.max(0, remaining))} ${copy.left}`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-200">
              <div
                className={`h-2 rounded-full ${overBudget ? "bg-red-600" : "bg-black"}`}
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href={`/${locale}/dashboard/trip/${trip.id}/budget`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-black px-4 py-2 text-center text-sm font-semibold leading-tight text-white transition hover:bg-zinc-800"
            >
              <WalletCards className="h-4 w-4 shrink-0" />
              {copy.reviewBudget}
            </Link>
            <Link
              href={`/${locale}/dashboard/trip/${trip.id}/expenses?addExpense=1`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-4 py-2 text-center text-sm font-semibold leading-tight text-black transition hover:border-black"
            >
              <Plus className="h-4 w-4 shrink-0" />
              {copy.addExpense}
            </Link>
            <Link
              href={`/${locale}/dashboard/trip/${trip.id}/budget?askAi=1`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-4 py-2 text-center text-sm font-semibold leading-tight text-black transition hover:border-black"
            >
              <Bot className="h-4 w-4 shrink-0" />
              {copy.askAiBudget}
            </Link>
          </div>
        </div>
        <CurrentTimeline copy={copy} summary={summary} locale={locale} />
      </div>
    </section>
  );
}

function CurrentTimeline({
  copy,
  summary,
  locale,
}: {
  copy: typeof es.dashboardPage;
  summary?: DashboardSummary;
  locale: string;
}) {
  const hasReservations = Boolean(summary?.pendingReservations.length);
  const hasExpenses = Boolean(summary?.recentExpenses.length);

  return (
    <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
      <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">
        {copy.timelineTitle}
      </p>
      <div className="space-y-3">
        <TimelineRow
          icon={WalletCards}
          title={copy.timelineBudget}
          text={
            summary
              ? `${formatCurrency(summary.spentSoFar)} ${copy.spentOf} ${formatCurrency(summary.totalBudget)}`
              : copy.timelineLoading
          }
        />
        <TimelineRow
          icon={TicketCheck}
          title={copy.timelineReservations}
          text={
            hasReservations
              ? `${summary!.pendingReservations[0].type} · ${formatCurrency(summary!.pendingReservations[0].amount)}`
              : copy.noPendingReservations
          }
        />
        <TimelineRow
          icon={ReceiptText}
          title={copy.timelineExpenses}
          text={
            hasExpenses
              ? `${summary!.recentExpenses[0].description} · ${formatCurrency(summary!.recentExpenses[0].amount)} · ${formatShortDate(summary!.recentExpenses[0].date, locale)}`
              : copy.noRecentExpenses
          }
        />
      </div>
    </div>
  );
}

function TimelineRow({
  icon: Icon,
  title,
  text,
}: {
  icon: ElementType;
  title: string;
  text: string;
}) {
  return (
    <div className="grid grid-cols-[32px_1fr] gap-3">
      <div className="grid h-8 w-8 place-items-center rounded-full bg-white text-black shadow-sm">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-black">{title}</p>
        <p className="truncate text-sm text-zinc-500">{text}</p>
      </div>
    </div>
  );
}

function TripSection({
  title,
  empty,
  trips,
  locale,
  copy,
  weatherData,
  today,
  onDelete,
}: {
  title: string;
  empty: string;
  trips: Trip[];
  locale: string;
  copy: typeof es.dashboardPage;
  weatherData: Record<number, WeatherData>;
  today: Date;
  onDelete: (id: number) => void;
}) {
  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold">{title}</h2>
      {trips.length === 0 ? (
        <EmptyInline text={empty} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {trips.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              locale={locale}
              copy={copy}
              weather={weatherData[trip.id]}
              today={today}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TripCard({
  trip,
  locale,
  copy,
  weather,
  today,
  onDelete,
}: {
  trip: Trip;
  locale: string;
  copy: typeof es.dashboardPage;
  weather?: WeatherData;
  today: Date;
  onDelete: (id: number) => void;
}) {
  const { data: session } = useSession();
  const start = normalizeDate(trip.startDate);
  const end = normalizeDate(trip.endDate);
  const variant = getTripTemporalStatus(trip, today);
  const daysToStart = diffDays(today, start);
  const daysToEnd = diffDays(today, end);
  const daysSinceEnd = diffDays(end, today);
  const isPremium = Boolean((session?.user as any)?.isPremium);
  const isUnlocked = isPremium || Boolean(trip.hasPaidForecast);

  const status =
    variant === "current"
      ? `${daysToEnd} ${copy.daysLeft}`
      : variant === "upcoming"
        ? `${copy.startsIn} ${daysToStart} ${copy.days}`
        : `${copy.daysAgo} ${daysSinceEnd} ${copy.days}`;

  return (
    <article className="relative rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <button
        onClick={() => onDelete(trip.id)}
        className="absolute right-3 top-3 rounded-full p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
        title={copy.deleteTrip}
        aria-label={copy.deleteTrip}
      >
        <X className="h-4 w-4" />
      </button>

      <Link href={`/${locale}/dashboard/trip/${trip.id}/main`} className="block">
        <span className="mb-4 inline-flex rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">
          {status}
        </span>
        <h3
          className="pr-8 text-xl font-bold text-black"
          style={{
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            overflowWrap: "anywhere",
          }}
        >
          {trip.name}
        </h3>
        <p className="mt-2 text-sm text-zinc-600">
          {formatDateRange(trip, locale)}
        </p>

        <div className="mt-5 grid gap-3 text-sm text-zinc-600">
          <InfoLine
            icon={Users}
            label={`${trip.travelers} ${copy.travelers}`}
          />
          <InfoLine
            icon={CalendarDays}
            label={`${copy.duration}: ${trip.durationDays} ${copy.days}`}
          />
          <InfoLine
            icon={CloudSun}
            label={
              weather?.main?.temp !== undefined
                ? formatWeatherRange(weather, copy, locale)
                : copy.weatherUnavailable
            }
          />
        </div>
      </Link>

      {isUnlocked && (
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-700">
          <CheckCircle2 className="h-4 w-4 text-black" />
          <span>
            {isPremium ? copy.premiumCoversTrip : copy.tripUnlocked}
          </span>
        </div>
      )}
    </article>
  );
}

function InputField({
  label,
  type,
  value,
  onChange,
  min,
  step,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  step?: string;
}) {
  return (
    <label className="flex flex-col">
      <span className="mb-1 text-sm font-medium">{label}</span>
      <input
        type={type}
        value={value}
        min={min}
        step={step}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
        required={type !== "number" || label.toLowerCase().includes("viaj") || label.toLowerCase().includes("travel")}
      />
    </label>
  );
}

function looksInvalidPlace(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  return (
    normalized.length < 3 ||
    /^(test|testing|prueba|asdf|qwerty|xxx|hola|hello|destino|destination)$/i.test(
      normalized
    )
  );
}

function hasUsableCoordinates(form: { latitude: string; longitude: string }) {
  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng);
}

function InfoPill({
  icon: Icon,
  text,
}: {
  icon: ElementType;
  text: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
      <Icon className="h-4 w-4 text-black" />
      <span>{text}</span>
    </div>
  );
}

function InfoLine({
  icon: Icon,
  label,
}: {
  icon: ElementType;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-4 w-4 text-black" />
      <span>{label}</span>
    </div>
  );
}

function EmptyInline({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-sm font-medium text-zinc-500">
      {text}
    </div>
  );
}

function normalizeDate(value: string) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function diffDays(from: Date, to: Date) {
  return Math.max(
    0,
    Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24))
  );
}

function byStartAsc(a: Trip, b: Trip) {
  return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
}

function byStartDesc(a: Trip, b: Trip) {
  return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
}

function getTripTemporalStatus(trip: Trip, today: Date) {
  const start = normalizeDate(trip.startDate);
  const end = normalizeDate(trip.endDate);
  if (start <= today && end >= today) return "current";
  if (start > today) return "upcoming";
  return "past";
}

function filterTitle(filter: TripStatus, copy: typeof es.dashboardPage) {
  if (filter === "current") return copy.currentTrips;
  if (filter === "upcoming") return copy.upcomingTrips;
  if (filter === "past") return copy.pastTrips;
  if (filter === "risk") return copy.riskTrips;
  return copy.allTrips;
}

function filterEmpty(filter: TripStatus, copy: typeof es.dashboardPage) {
  if (filter === "current") return copy.noCurrentTrips;
  if (filter === "upcoming") return copy.noUpcomingTrips;
  if (filter === "past") return copy.noPastTrips;
  if (filter === "risk") return copy.noRiskTrips;
  return copy.empty;
}

function isSummaryAtRisk(summary?: DashboardSummary) {
  if (!summary) return false;
  if (summary.forecastAlertCount > 0) return true;
  if (summary.totalBudget <= 0) return false;

  return (
    summary.spentSoFar > summary.totalBudget ||
    summary.totalForecast > summary.totalBudget
  );
}

function getTripForecastTiming(trip: Trip, today: Date) {
  const fallbackDays = Math.max(1, Number(trip.durationDays) || 1);
  const start = normalizeDate(trip.startDate);
  const end = normalizeDate(trip.endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { totalDays: fallbackDays, daysElapsed: Math.min(1, fallbackDays) };
  }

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

function formatDateRange(trip: Trip, locale: string) {
  const formatter = new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return `${formatter.format(new Date(trip.startDate))} - ${formatter.format(
    new Date(trip.endDate)
  )}`;
}

function formatShortDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-US", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatCurrentWeather(
  weather: WeatherData,
  copy: typeof es.dashboardPage,
  locale: string
) {
  const description = weather.weather?.[0]?.description || copy.todayLabel;
  const translated =
    locale === "es" ? translateWeatherDescription(description) : description;
  const current = Math.round(weather.main?.temp || 0);
  const label = locale === "es" ? "Ahora" : "Now";

  return `${label} ${current}\u00baC - ${capitalizeFirst(translated)}`;
}

function formatWeatherRange(
  weather: WeatherData,
  copy: typeof es.dashboardPage,
  locale: string
) {
  const description = weather.weather?.[0]?.description || copy.todayLabel;
  const translated =
    locale === "es" ? translateWeatherDescription(description) : description;
  const current = Math.round(weather.main?.temp || 0);
  const max = Math.round(weather.main?.temp_max ?? current);
  const min = Math.round(weather.main?.temp_min ?? current);

  return `max ${max}\u00ba / min ${min}\u00ba - ${capitalizeFirst(translated)}`;
}

function formatWeather(
  weather: WeatherData,
  copy: typeof es.dashboardPage,
  locale: string
) {
  const description = weather.weather?.[0]?.description || copy.todayLabel;
  const translated =
    locale === "es" ? translateWeatherDescription(description) : description;

  const current = Math.round(weather.main?.temp || 0);
  const max = Math.round(weather.main?.temp_max ?? current);
  const min = Math.round(weather.main?.temp_min ?? current);

  return `${current}ºC · ${max}º / ${min}º - ${capitalizeFirst(translated)}`;
}

function translateWeatherDescription(description: string) {
  const normalized = description.toLowerCase();
  const translations: Record<string, string> = {
    "clear sky": "cielo despejado",
    "few clouds": "pocas nubes",
    "scattered clouds": "nubes dispersas",
    "broken clouds": "nubes rotas",
    "overcast clouds": "cielo cubierto",
    "light rain": "lluvia ligera",
    "moderate rain": "lluvia moderada",
    "heavy intensity rain": "lluvia intensa",
    thunderstorm: "tormenta",
    snow: "nieve",
    mist: "neblina",
  };

  return translations[normalized] || description;
}

function capitalizeFirst(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
