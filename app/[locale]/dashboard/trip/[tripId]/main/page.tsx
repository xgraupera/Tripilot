"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ElementType } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import {
  CalendarDays,
  ReceiptText,
  Save,
  TicketCheck,
  Users,
  WalletCards,
} from "lucide-react";
import NavBar from "@/components/NavBar";
import BudgetSetupWizard from "@/components/BudgetSetupWizard";
import { showToast } from "@/components/ui/feedback";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import { TRIP_NAME_MAX_LENGTH } from "@/lib/tripLimits";
import { trackEvent } from "@/lib/analytics";

type Trip = {
  id: number;
  name: string;
  origin: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  travelers: number;
  latitude: number | null;
  longitude: number | null;
  targetBudget: number | null;
  totalBudget: number;
  spentSoFar: number;
  hasCompletedBudgetSetup: boolean;
};

export default function TripMainPage() {
  return (
    <SessionProvider>
      <TripMainContent />
    </SessionProvider>
  );
}

function TripMainContent() {
  const params = useParams<{ locale: string; tripId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = params?.locale === "es" ? "es" : "en";
  const tripId = params?.tripId;
  const t = locale === "es" ? es : en;

  const [draft, setDraft] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const confirmedStripeReturn = useRef(false);

  useEffect(() => {
    async function fetchTrip() {
      if (!tripId) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/trips/${tripId}`);
        if (res.ok) {
          const data = await res.json();
          setDraft({
            id: data.id,
            name: data.name,
            origin: data.origin || "",
            startDate: data.startDate,
            endDate: data.endDate,
            durationDays: data.durationDays || 0,
            travelers: data.travelers || 1,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            targetBudget: data.targetBudget ?? null,
            totalBudget: data.totalBudget || 0,
            spentSoFar: data.spentSoFar || 0,
            hasCompletedBudgetSetup: Boolean(data.hasCompletedBudgetSetup),
          });
        }
      } finally {
        setLoading(false);
      }
    }

    fetchTrip();
  }, [tripId]);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    const paid = searchParams.get("paid");

    if (!tripId || paid !== "1" || !sessionId || confirmedStripeReturn.current) {
      return;
    }

    confirmedStripeReturn.current = true;

    async function confirmTripPayment() {
      try {
        const res = await fetch("/api/pay/trip/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: Number(tripId), sessionId }),
        });

        if (res.ok) {
          showToast({
            title:
              locale === "es"
                ? "Forecast desbloqueado"
                : "Forecast unlocked",
            variant: "success",
          });
        } else {
          showToast({
            title:
              locale === "es"
                ? "No se pudo confirmar el pago"
                : "Could not confirm payment",
            variant: "error",
          });
        }
      } finally {
        router.replace(`/${locale}/dashboard/trip/${tripId}/main`, {
          scroll: false,
        });
      }
    }

    confirmTripPayment();
  }, [locale, router, searchParams, tripId]);

  const remaining = useMemo(() => {
    if (!draft) return 0;
    return draft.totalBudget - draft.spentSoFar;
  }, [draft]);

  const spentPercentage = useMemo(() => {
    if (!draft?.totalBudget) return 0;
    return Math.min(999, (draft.spentSoFar / draft.totalBudget) * 100);
  }, [draft]);

  function updateDraft(field: keyof Trip, value: string) {
    if (!draft) return;

    const numericFields: Array<keyof Trip> = [
      "travelers",
      "durationDays",
      "latitude",
      "longitude",
      "targetBudget",
    ];

    const next = {
      ...draft,
      [field]: numericFields.includes(field)
        ? value === ""
          ? null
          : Number(value)
        : value,
    } as Trip;

    if (field === "startDate" || field === "endDate") {
      const start = new Date(next.startDate);
      const end = new Date(next.endDate);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        next.durationDays =
          Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1;
      }
    }

    setDraft(next);
  }

  async function handleSave() {
    if (!draft || !tripId) return;

    const start = new Date(draft.startDate);
    const end = new Date(draft.endDate);
    if (start > end) {
      setMessage(t.errors.tripDate);
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          origin: draft.origin,
          startDate: draft.startDate,
          endDate: draft.endDate,
          durationDays: draft.durationDays,
          travelers: draft.travelers,
          targetBudget: draft.targetBudget,
          latitude: draft.latitude,
          longitude: draft.longitude,
          description: "",
          cities: [],
        }),
      });

      if (res.ok) {
        trackEvent("trip_updated", {
          locale,
          trip_id: draft.id,
          travelers: draft.travelers,
          duration_days: draft.durationDays,
        });
      }
      setMessage(res.ok ? t.success.tripUpdated : t.errors.tripSave);
    } catch {
      setMessage(t.errors.network);
    } finally {
      setSaving(false);
    }
  }

  if (loading || !draft) {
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

  const quickLinks = [
    { href: "budget", label: t.tripmainpage.budgetPlanning, icon: WalletCards },
    { href: "reservations", label: t.tripmainpage.reservationsTracker, icon: TicketCheck },
    { href: "expenses", label: t.tripmainpage.expensesLog, icon: ReceiptText },
  ];

  return (
    <>
      <NavBar tripId={tripId} />
      <main className="min-h-screen bg-zinc-50 px-6 pt-28 pb-16 text-black md:px-10">
        <section className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">
                {t.tripmainpage.mainOverview}
              </p>
              <h1
                className="text-4xl font-extrabold tracking-tight"
                style={{
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  overflowWrap: "anywhere",
                }}
              >
                {draft.name}
              </h1>
              <p className="mt-3 max-w-2xl text-lg leading-8 text-zinc-600">
                {t.tripmainpage.welcomeIntro}
              </p>
            </div>
            <button
              onClick={() => router.push(`/${locale}/dashboard`)}
              className="rounded-full border border-zinc-300 bg-white px-5 py-3 font-semibold text-black transition hover:border-black"
            >
              {t.tripmainpage.backDashboard}
            </button>
          </div>

          <section className="grid gap-4 md:grid-cols-4">
            <Metric icon={WalletCards} label={t.tripmainpage.totalBudget} value={`${draft.totalBudget.toFixed(2)} EUR`} />
            <Metric icon={ReceiptText} label={t.tripmainpage.spentSoFar} value={`${draft.spentSoFar.toFixed(2)} EUR`} />
            <Metric icon={WalletCards} label={t.tripmainpage.remainingBudget} value={`${remaining.toFixed(2)} EUR`} />
            <Metric icon={CalendarDays} label={t.tripmainpage.spentPercentage} value={`${spentPercentage.toFixed(1)}%`} />
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-2xl font-bold">{t.tripmainpage.tripDetails}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <InputField
                  label={t.tripmainpage.tripName}
                  value={draft.name}
                  onChange={(value) =>
                    updateDraft("name", value.slice(0, TRIP_NAME_MAX_LENGTH))
                  }
                  maxLength={TRIP_NAME_MAX_LENGTH}
                  hint={`${draft.name.length}/${TRIP_NAME_MAX_LENGTH}`}
                />
                <InputField label={t.tripmainpage.origin} value={draft.origin} onChange={(value) => updateDraft("origin", value)} />
                <InputField label={t.tripmainpage.travelers} type="number" value={String(draft.travelers)} onChange={(value) => updateDraft("travelers", value)} />
                                                <InputField label={t.tripmainpage.durationDays} type="number" value={String(draft.durationDays)} onChange={() => undefined} readOnly />
                <InputField label={t.tripmainpage.startDate} type="date" value={dateInputValue(draft.startDate)} onChange={(value) => updateDraft("startDate", value)} />
                <InputField label={t.tripmainpage.endDate} type="date" value={dateInputValue(draft.endDate)} onChange={(value) => updateDraft("endDate", value)} />

                <InputField label={t.tripmainpage.latitude} type="number" value={draft.latitude?.toString() || ""} onChange={(value) => updateDraft("latitude", value)} />
                <InputField label={t.tripmainpage.longitude} type="number" value={draft.longitude?.toString() || ""} onChange={(value) => updateDraft("longitude", value)} />

              </div>

              {message && (
                <p className="mt-4 rounded-md bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-700">
                  {message}
                </p>
              )}

              <button
                onClick={handleSave}
                disabled={saving}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-black px-4 font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? t.creating : t.tripmainpage.saveChanges}
              </button>
            </section>

            <aside className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-2xl font-bold">{t.tripmainpage.quickAccess}</h2>
              <div className="grid gap-3">
                {quickLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={`/${locale}/dashboard/trip/${tripId}/${item.href}`}
                    className="flex items-center gap-3 rounded-2xl border border-zinc-200 p-4 font-semibold text-black transition hover:bg-zinc-100"
                  >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                ))}
              </div>

              
            </aside>
          </div>

          {!draft.hasCompletedBudgetSetup && (
            <BudgetSetupWizard
              tripId={draft.id}
              locale={locale}
              targetBudget={draft.targetBudget}
              origin={draft.origin}
              tripName={draft.name}
              destinationLatitude={draft.latitude}
              destinationLongitude={draft.longitude}
              durationDays={draft.durationDays}
              travelers={draft.travelers}
              onComplete={(totalBudget) =>
                setDraft((current) =>
                  current
                    ? {
                        ...current,
                        totalBudget,
                        hasCompletedBudgetSetup: true,
                      }
                    : current
                )
              }
            />
          )}
        </section>
      </main>
    </>
  );
}

function Metric({ icon: Icon, label, value }: { icon: ElementType; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <Icon className="mb-4 h-5 w-5 text-black" />
      <p className="text-sm font-medium text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = "text",
  readOnly = false,
  maxLength,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  readOnly?: boolean;
  maxLength?: number;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between gap-2 text-sm font-medium text-zinc-700">
        <span>{label}</span>
        {hint && <span className="text-xs text-zinc-500">{hint}</span>}
      </span>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white read-only:bg-zinc-100"
      />
    </label>
  );
}

function dateInputValue(value: string) {
  return value ? value.split("T")[0] : "";
}
