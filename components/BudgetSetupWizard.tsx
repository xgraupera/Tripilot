"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Info, Loader2, WalletCards } from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import { trackEvent } from "@/lib/analytics";

type BudgetCategory = {
  key: string;
  type: "fixed" | "variable" | "mixed";
  group: "main" | "extra";
};

interface Props {
  tripId: number;
  locale?: string;
  defaults?: Record<string, number>;
  targetBudget?: number | null;
  origin?: string | null;
  tripName?: string;
  destinationLatitude?: number | null;
  destinationLongitude?: number | null;
  durationDays?: number;
  travelers?: number;
  onComplete: (totalBudget: number) => void;
}

type AiState = {
  status: "idle" | "loading" | "ready" | "error";
  source?: "ai" | "fallback";
  fit?: "fits" | "tight" | "unrealistic";
  summary?: string;
  warnings: string[];
};

type RouteContextSuggestion = {
  relation?: string;
  originRegion?: string;
  destinationRegion?: string;
  sameEconomicArea?: boolean;
  requiresSim?: boolean;
  requiresDocumentationBudget?: boolean;
  requiresHealthBudget?: boolean;
  note?: string;
};

type BudgetSetupData = {
  source?: "ai" | "fallback";
  fit?: "fits" | "tight" | "unrealistic";
  summary?: string;
  recommendedBudget?: number;
  budgetGap?: number;
  targetBudget?: number;
  categories?: Array<{ category: string; amount: number; reason?: string }>;
  warnings?: string[];
  routeContext?: RouteContextSuggestion;
  destinationQuality?: {
    isPlausibleDestination?: boolean;
    confidence?: number;
    note?: string;
  };
  errorCode?: "invalid_destination";
};

type ComfortLevel = "lean" | "standard" | "comfort";

const AI_BUDGET_CACHE_VERSION = 13;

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
  targetBudget,
  origin,
  tripName,
  destinationLatitude,
  destinationLongitude,
  durationDays,
  travelers,
  onComplete,
}: Props) {
  const t = locale === "es" ? es : en;
  const [saving, setSaving] = useState(false);
  const [aiState, setAiState] = useState<AiState>({
    status: "idle",
    warnings: [],
  });
  const [setupTargetBudget, setSetupTargetBudget] = useState(() =>
    targetBudget && targetBudget > 0 ? String(Math.round(targetBudget)) : ""
  );
  const [comfortLevel, setComfortLevel] = useState<ComfortLevel>("standard");
  const [categoryReasons, setCategoryReasons] = useState<Record<string, string>>({});
  const [lastAiProposal, setLastAiProposal] = useState<BudgetSetupData | null>(
    null
  );
  const [showReview, setShowReview] = useState(false);
  const aiRequested = useRef(false);
  const [values, setValues] = useState<Record<string, number>>(() =>
    BUDGET_CATEGORIES.reduce(
      (acc, category) => ({
        ...acc,
        [category.key]: defaults?.[category.key] ?? 0,
      }),
      {}
    )
  );

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, []);

  async function requestAiBudget(target: number, forceRefresh = false) {
    if (!target || target <= 0) {
      setAiState({
        status: "error",
        summary: t.tripmainpage.budgetSetupTargetRequired,
        warnings: [],
      });
      return;
    }

    const requestPayload = {
      tripId,
      origin: origin || "",
      destination: tripName || "",
      totalBudget: target,
      currency: "EUR",
      locale,
      travelers: travelers || 1,
      durationDays: durationDays || 1,
      comfortLevel,
      travelStyle: "balanced",
      hasDestinationCoordinates:
        typeof destinationLatitude === "number" &&
        Number.isFinite(destinationLatitude) &&
        typeof destinationLongitude === "number" &&
        Number.isFinite(destinationLongitude),
    };
    const cacheKey = `tripilot.aiBudgetSetup.${JSON.stringify(requestPayload)}`;

    setAiState({ status: "loading", warnings: [] });

    if (!forceRefresh) {
      try {
        const cached = window.localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (
            Date.now() - Number(parsed.createdAt) < 30 * 60 * 1000 &&
            parsed.version === AI_BUDGET_CACHE_VERSION &&
            hasValidCategories(parsed.data)
          ) {
            applyAiBudget(parsed.data);
            return;
          }
          window.localStorage.removeItem(cacheKey);
        }
      } catch {
        window.localStorage.removeItem(cacheKey);
      }
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45_000);

    try {
      const res = await fetch("/api/ai/budget-setup", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });

      if (!res.ok) {
        setAiState({
          status: "error",
          summary: t.tripmainpage.budgetSetupAiError,
          warnings: [],
        });
        return;
      }

      const data = await res.json();
      if (data?.errorCode === "invalid_destination") {
        const summary =
          typeof data.summary === "string"
            ? data.summary
            : t.tripmainpage.budgetSetupAiError;
        setAiState({
          status: "error",
          source: data.source === "fallback" ? "fallback" : "ai",
          fit: "unrealistic",
          summary,
          warnings: normalizeWarnings(data.warnings, summary),
        });
        window.localStorage.removeItem(cacheKey);
        return;
      }
      if (!hasValidCategories(data)) {
        applyAiBudget(buildLocalBudget(target));
        return;
      }
      if (data.source === "ai") {
        window.localStorage.setItem(
          cacheKey,
          JSON.stringify({
            version: AI_BUDGET_CACHE_VERSION,
            createdAt: Date.now(),
            data,
          })
        );
      } else {
        window.localStorage.removeItem(cacheKey);
      }
      applyAiBudget(data);
    } catch {
      applyAiBudget(buildLocalBudget(target));
    } finally {
      window.clearTimeout(timeout);
    }
  }

  useEffect(() => {
    if (defaults || !targetBudget || targetBudget <= 0 || aiRequested.current) {
      return;
    }

    aiRequested.current = true;
    setSetupTargetBudget(String(Math.round(targetBudget)));
    requestAiBudget(targetBudget);
  }, [
    defaults,
    destinationLatitude,
    destinationLongitude,
    durationDays,
    targetBudget,
    travelers,
    tripName,
    origin,
    locale,
    comfortLevel,
  ]);

  const activeTargetBudget = Number(setupTargetBudget) || 0;

  const total = useMemo(
    () =>
      BUDGET_CATEGORIES.reduce(
        (sum, category) => sum + (Number(values[category.key]) || 0),
        0
      ),
    [values]
  );

  function buildLocalBudget(target: number): BudgetSetupData {
    const days = Math.max(1, durationDays || 1);
    const people = Math.max(1, travelers || 1);
    const nights = Math.max(1, days - 1);
    const rooms = Math.max(1, Math.ceil(people / 2));
    const source = normalizePlaceText(origin || "");
    const destination = normalizePlaceText(tripName || "");
    const sourceZone = detectZone(source);
    const destinationZone = detectZone(destination);
    const intraEurope = sourceZone === "europe" && destinationZone === "europe";
    const sameCountry =
      Boolean(source) &&
      Boolean(destination) &&
      ((source.includes("spain") && destination.includes("spain")) ||
        (source.includes("espana") && destination.includes("espana")) ||
        (source.includes("españa") && destination.includes("españa")));
    const expensive =
      destination.includes("tokyo") ||
      destination.includes("tokio") ||
      destination.includes("japan") ||
      destination.includes("japon") ||
      destination.includes("osaka") ||
      destination.includes("kyoto") ||
      destination.includes("new york") ||
      destination.includes("london") ||
      destination.includes("paris") ||
      destination.includes("singapore") ||
      destination.includes("singapur");
    const longHaulBudgetDestination =
      THAILAND_SIGNALS.some((signal) => destination.includes(signal)) ||
      destination.includes("mexico");
    const longHaulDestination =
      expensive ||
      longHaulBudgetDestination ||
      destinationZone === "asia" ||
      destinationZone === "america";
    const longTrip = days >= 5;
    const needsSim = !intraEurope && sourceZone !== destinationZone;
    const shortTripFactor = days <= 2 ? 0.68 : days <= 3 ? 0.82 : 1;
    const routeFactor = sameCountry ? 0.76 : intraEurope ? (days <= 3 ? 0.82 : 0.88) : 1;
    const flightBase = sameCountry
      ? 65
      : intraEurope
        ? days <= 3
          ? 95
          : 115
        : expensive
          ? 680
          : longHaulDestination
            ? 600
            : 240;
    const nightlyBase =
      (expensive ? 145 : longHaulBudgetDestination ? 78 : 95) * routeFactor;
    const dailyBase =
      (expensive ? 68 : longHaulBudgetDestination ? 38 : 45) * routeFactor;
    const base: Record<string, number> = {
      Flights: flightBase * people,
      Accommodation: nightlyBase * nights * rooms,
      "Internal Transport": longTrip
        ? (expensive ? 180 : sameCountry ? 60 : intraEurope ? 80 : 120)
        : 0,
      Health: intraEurope ? 0 : 35 * people,
      Documentation: intraEurope ? 0 : 25 * people,
      Activities:
        (expensive ? 210 : 160) *
        routeFactor *
        shortTripFactor *
        Math.max(0.75, people / 2),
      Meals: dailyBase * people * days,
      "Technology/SIM": needsSim ? 22 * people : 0,
      Others: Math.max(
        intraEurope ? (days <= 3 ? 35 : 50) : 80,
        dailyBase * people * days * 0.1
      ),
    };
    const comfortFactor =
      comfortLevel === "comfort" ? 1.18 : comfortLevel === "lean" ? 0.86 : 1;
    const baseTotal =
      Object.values(base).reduce((sum, value) => sum + value, 0) *
      comfortFactor;
    const recommendedBudget =
      Math.ceil((baseTotal * (intraEurope && days <= 3 ? 1.04 : 1.08)) / 50) *
      50;
    const fit =
      target < recommendedBudget * 0.78
        ? "unrealistic"
        : target < recommendedBudget * 0.95
          ? "tight"
          : "fits";
    const active = BUDGET_CATEGORIES.filter((category) => base[category.key] > 0);
    const activeTotal = active.reduce(
      (sum, category) => sum + base[category.key],
      0
    );
    const categories = active.map((category) => ({
      category: category.key,
      amount: Math.max(
        0,
        Math.round((base[category.key] / activeTotal) * recommendedBudget)
      ),
      reason: "Local estimate",
    }));
    const roundedTotal = categories.reduce((sum, item) => sum + item.amount, 0);
    const delta = Math.round(recommendedBudget - roundedTotal);
    const others = categories.find((item) => item.category === "Others");
    if (others) others.amount = Math.max(0, others.amount + delta);

    return {
      source: "fallback",
      fit,
      summary:
        locale === "es"
          ? `Tripilot ha preparado una propuesta local de ${formatCurrency(recommendedBudget)} usando origen, destino, días y viajeros.`
          : `Tripilot prepared a local proposal of ${formatCurrency(recommendedBudget)} using origin, destination, days, and travelers.`,
      recommendedBudget,
      targetBudget: target,
      budgetGap: Math.max(0, recommendedBudget - target),
      categories,
      warnings:
        target < recommendedBudget
          ? [
              formatTemplate(t.tripmainpage.budgetSetupLowBudgetWarning, {
                recommended: formatCurrency(recommendedBudget),
                gap: formatCurrency(recommendedBudget - target),
              }),
            ]
          : [],
    };
  }

  function applyAiBudget(data: BudgetSetupData) {
    const suggestions = Array.isArray(data.categories) ? data.categories : [];
    const nextReasons: Record<string, string> = {};

    setValues((current) => {
      const next = { ...current };
      suggestions.forEach((suggestion: any) => {
        const key = suggestion.category;
        if (BUDGET_CATEGORIES.some((category) => category.key === key)) {
          next[key] = Number(suggestion.amount) || 0;
          if (shouldShowReason(suggestion.reason)) {
            nextReasons[key] = suggestion.reason.trim();
          }
        }
      });
      return next;
    });

    setCategoryReasons(nextReasons);
    setLastAiProposal(data);
    setShowReview(false);
    setAiState({
      status: "ready",
      source: data.source === "fallback" ? "fallback" : "ai",
      fit: ["fits", "tight", "unrealistic"].includes(data.fit || "")
        ? data.fit
        : undefined,
      summary:
        typeof data.summary === "string"
          ? data.summary
          : t.tripmainpage.budgetSetupAiReady,
      warnings: normalizeWarnings(data.warnings, data.summary),
    });
  }

  function hasValidCategories(data: any) {
    return (
      data &&
      Array.isArray(data.categories) &&
      data.categories.some(
        (item: any) =>
          BUDGET_CATEGORIES.some((category) => category.key === item.category) &&
          Number(item.amount) > 0
      )
    );
  }

  function updateCategory(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: Number(value) || 0 }));
    setShowReview(false);
  }

  async function finish() {
    setSaving(true);
    try {
      const res = await fetch("/api/budget/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          locale,
          categories: BUDGET_CATEGORIES.map((category) => ({
            key: category.key,
            value: values[category.key] || 0,
          })),
          aiProposal: lastAiProposal
            ? {
                ...lastAiProposal,
                comfortLevel,
                savedValues: values,
              }
            : null,
        }),
      });

      if (res.ok) {
        trackEvent("budget_setup_completed", {
          trip_id: tripId,
          locale: locale ?? "en",
          total_budget: total,
          comfort_level: comfortLevel,
          ai_source: lastAiProposal?.source ?? null,
          ai_fit: lastAiProposal?.fit ?? null,
        });
        onComplete(total);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tripilot-budget-wizard fixed inset-0 z-[2147483647] flex h-[100dvh] min-h-[100svh] w-full min-w-0 items-start justify-center overflow-y-auto overflow-x-hidden overscroll-contain bg-zinc-50 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:items-center sm:px-4 sm:py-8">
      <section className="max-h-[calc(100dvh-2rem)] w-full max-w-3xl overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-4 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-h-[90vh] sm:p-6">
        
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
          {!defaults && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="mb-2 flex items-center gap-2 text-sm font-bold text-black">
                    <Bot className="h-4 w-4" />
                    {t.tripmainpage.budgetSetupAiTitle}
                  </p>
                  <p className="text-sm leading-6 text-zinc-600">
                    {activeTargetBudget > 0
                      ? formatTemplate(t.tripmainpage.budgetSetupTargetBudget, {
                          amount: formatCurrency(activeTargetBudget),
                        })
                      : t.tripmainpage.budgetSetupTargetMissing}
                  </p>
                </div>
                {aiState.fit && (
                  <span className={fitClass(aiState.fit)}>
                    {fitLabel(aiState.fit, t)}
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <label className="flex-1">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
                    {t.tripmainpage.budgetSetupTargetInput}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={setupTargetBudget}
                    onChange={(event) => {
                      setSetupTargetBudget(event.target.value);
                      setShowReview(false);
                    }}
                    className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
                    placeholder="0"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => requestAiBudget(activeTargetBudget, true)}
                  disabled={aiState.status === "loading" || activeTargetBudget <= 0}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 sm:self-end"
                >
                  {aiState.status === "loading"
                    ? t.tripmainpage.budgetSetupAiLoading
                    : t.tripmainpage.budgetSetupGenerateAi}
                </button>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  {t.tripmainpage.budgetSetupModeLabel}
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(["lean", "standard", "comfort"] as ComfortLevel[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setComfortLevel(mode);
                          setShowReview(false);
                        }}
                        className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                          comfortLevel === mode
                            ? "border-black bg-black text-white"
                            : "border-zinc-200 bg-white text-zinc-700 hover:border-black"
                        }`}
                      >
                        {comfortLabel(mode, t)}
                      </button>
                    )
                  )}
                </div>
                <p className="mt-2 text-xs leading-5 text-zinc-500">
                  {comfortDescription(comfortLevel, t)}
                </p>
              </div>

              {aiState.status === "loading" && (
                <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-zinc-600">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.tripmainpage.budgetSetupAiLoading}
                </p>
              )}

              {aiState.summary && aiState.status !== "loading" && (
                <p className="mt-3 text-sm leading-6 text-zinc-600">
                  {aiState.summary}
                </p>
              )}

              {aiState.warnings.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm leading-6 text-zinc-600">
                  {aiState.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="mx-auto w-full max-w-xs rounded-md border border-zinc-200 bg-white p-4 text-center">
    <WalletCards className="mx-auto mb-2 h-5 w-5 text-black" />
    <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
      {t.tripmainpage.budgetSetupTotal}
    </p>
    <p className="text-2xl font-extrabold">{total.toFixed(2)} EUR</p>
    {activeTargetBudget > 0 && total > 0 && (
      <p className="mt-2 text-xs font-semibold text-zinc-500">
        {formatTemplate(t.tripmainpage.budgetSetupObjectiveCompare, {
          objective: formatCurrency(activeTargetBudget),
        })}
      </p>
    )}
  </div>
        </div>

        <BudgetGroup
          title={t.tripmainpage.budgetSetupMain}
          categories={BUDGET_CATEGORIES.filter((c) => c.group === "main")}
          values={values}
          reasons={categoryReasons}
          t={t}
          onChange={updateCategory}
        />

        <BudgetGroup
          title={t.tripmainpage.budgetSetupExtra}
          categories={BUDGET_CATEGORIES.filter((c) => c.group === "extra")}
          values={values}
          reasons={categoryReasons}
          t={t}
          onChange={updateCategory}
        />

        {showReview && (
          <section className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">
                  {t.tripmainpage.budgetSetupReviewEyebrow}
                </p>
                <h3 className="mt-1 text-xl font-extrabold text-black">
                  {t.tripmainpage.budgetSetupReviewTitle}
                </h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600">
                  {t.tripmainpage.budgetSetupReviewIntro}
                </p>
              </div>
              {aiState.fit && (
                <span className={fitClass(aiState.fit)}>
                  {fitLabel(aiState.fit, t)}
                </span>
              )}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <ReviewMetric
                label={t.tripmainpage.budgetSetupTotal}
                value={formatCurrency(total)}
              />
              <ReviewMetric
                label={t.tripmainpage.budgetSetupTargetInput}
                value={formatCurrency(activeTargetBudget)}
              />
              <ReviewMetric
                label={t.tripmainpage.budgetSetupModeLabel}
                value={comfortLabel(comfortLevel, t)}
              />
            </div>
            {lastAiProposal?.routeContext?.note && (
              <p className="mt-4 rounded-2xl border border-zinc-200 bg-white p-3 text-sm leading-6 text-zinc-600">
                {lastAiProposal.routeContext.note}
              </p>
            )}
          </section>
        )}

        <button
          onClick={() => {
            if (!showReview) {
              setShowReview(true);
              return;
            }
            finish();
          }}
          disabled={saving}
          className="mt-6 h-11 w-full rounded-full bg-black font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
        >
          {saving
            ? t.tripmainpage.budgetSetupSaving
            : showReview
              ? t.tripmainpage.budgetSetupConfirmSave
              : t.tripmainpage.budgetSetupReviewButton}
        </button>
      </section>
    </div>
  );
}

function BudgetGroup({
  title,
  categories,
  values,
  reasons,
  t,
  onChange,
}: {
  title: string;
  categories: BudgetCategory[];
  values: Record<string, number>;
  reasons: Record<string, string>;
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
            {reasons[category.key] && (
              <p className="mt-2 text-xs leading-5 text-zinc-500">
                {reasons[category.key]}
              </p>
            )}
          </label>
        ))}
      </div>
    </div>
  );
}

function ReviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-lg font-extrabold text-black">{value}</p>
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTemplate(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{{${key}}}`, value),
    template
  );
}

function normalizeWarnings(value: unknown, summary?: unknown) {
  if (!Array.isArray(value)) return [];

  const normalizedSummary =
    typeof summary === "string" ? summary.trim().toLowerCase() : "";
  const seen = new Set<string>();

  return value
    .filter((warning): warning is string => typeof warning === "string")
    .map((warning) => warning.trim())
    .filter((warning) => {
      const key = warning.toLowerCase();
      if (!warning || key === normalizedSummary || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function shouldShowReason(value: unknown) {
  if (typeof value !== "string") return false;

  const normalized = normalizePlaceText(value.trim());
  if (!normalized) return false;

  const genericReasons = [
    "estimación ajustada a los días, viajeros y destino del viaje.",
    "estimate adjusted to the trip days, travelers, and destination.",
    "local estimate",
    "scaled from trip details.",
    "suggested by tripilot ai.",
  ];

  return !genericReasons.includes(normalized);
}

function fitLabel(fit: NonNullable<AiState["fit"]>, t: typeof es) {
  if (fit === "fits") return t.tripmainpage.budgetSetupFitFits;
  if (fit === "tight") return t.tripmainpage.budgetSetupFitTight;
  return t.tripmainpage.budgetSetupFitUnrealistic;
}

function fitClass(fit: NonNullable<AiState["fit"]>) {
  const base =
    "inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide";
  if (fit === "fits") return `${base} bg-emerald-50 text-emerald-700`;
  if (fit === "tight") return `${base} bg-amber-50 text-amber-700`;
  return `${base} bg-red-50 text-red-700`;
}

function comfortLabel(mode: ComfortLevel, t: typeof es) {
  if (mode === "lean") return t.tripmainpage.budgetSetupModeLean;
  if (mode === "comfort") return t.tripmainpage.budgetSetupModeComfort;
  return t.tripmainpage.budgetSetupModeStandard;
}

function comfortDescription(mode: ComfortLevel, t: typeof es) {
  if (mode === "lean") return t.tripmainpage.budgetSetupModeLeanDescription;
  if (mode === "comfort") return t.tripmainpage.budgetSetupModeComfortDescription;
  return t.tripmainpage.budgetSetupModeStandardDescription;
}

function normalizePlaceText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const THAILAND_SIGNALS = [
  "bangkok",
  "thailand",
  "tailandia",
  "phuket",
  "chiang mai",
  "krung thep",
  "krungthep",
  "\u0e01\u0e23\u0e38\u0e07\u0e40\u0e17\u0e1e",
  "\u0e1b\u0e23\u0e30\u0e40\u0e17\u0e28\u0e44\u0e17\u0e22",
  "\u0e44\u0e17\u0e22",
];

function detectZone(value: string) {
  const normalized = normalizePlaceText(value);
  const europeSignals = [
    "europe",
    "europa",
    "schengen",
    "spain",
    "espana",
    "barcelona",
    "madrid",
    "germany",
    "alemania",
    "deutschland",
    "nuremberg",
    "nurnberg",
    "bavaria",
    "bayern",
    "france",
    "francia",
    "italy",
    "italia",
    "austria",
    "portugal",
    "netherlands",
    "paises bajos",
    "belgium",
    "belgica",
    "czech",
    "czechia",
    "chequia",
    "ireland",
    "irlanda",
    "switzerland",
    "suiza",
    "poland",
    "polonia",
  ];
  if (europeSignals.some((signal) => normalized.includes(signal))) {
    return "europe";
  }

  if (
    normalized.includes("spain") ||
    normalized.includes("espana") ||
    normalized.includes("españa") ||
    normalized.includes("madrid") ||
    normalized.includes("barcelona") ||
    normalized.includes("rome") ||
    normalized.includes("roma") ||
    normalized.includes("italy") ||
    normalized.includes("italia") ||
    normalized.includes("france") ||
    normalized.includes("francia") ||
    normalized.includes("paris") ||
    normalized.includes("london") ||
    normalized.includes("londres") ||
    normalized.includes("united kingdom") ||
    normalized.includes("reino unido") ||
    normalized.includes("england") ||
    normalized.includes("inglaterra") ||
    normalized.includes("uk") ||
    normalized.includes("dublin") ||
    normalized.includes("ireland") ||
    normalized.includes("irlanda") ||
    normalized.includes("vienna") ||
    normalized.includes("viena") ||
    normalized.includes("austria") ||
    normalized.includes("prague") ||
    normalized.includes("praga") ||
    normalized.includes("czech") ||
    normalized.includes("chequia") ||
    normalized.includes("portugal") ||
    normalized.includes("germany") ||
    normalized.includes("alemania") ||
    normalized.includes("netherlands") ||
    normalized.includes("paises bajos") ||
    normalized.includes("países bajos")
  ) {
    return "europe";
  }

  const asiaSignals = [
    "asia",
    "tokyo",
    "tokio",
    "japan",
    "japon",
    "osaka",
    "kyoto",
    "singapore",
    "singapur",
    ...THAILAND_SIGNALS,
  ];
  if (asiaSignals.some((signal) => normalized.includes(signal))) {
    return "asia";
  }

  if (
    normalized.includes("tokyo") ||
    normalized.includes("japan") ||
    normalized.includes("japon") ||
    normalized.includes("japón") ||
    normalized.includes("bangkok") ||
    normalized.includes("thailand") ||
    normalized.includes("asia")
  ) {
    return "asia";
  }

  if (
    normalized.includes("new york") ||
    normalized.includes("united states") ||
    normalized.includes("usa") ||
    normalized.includes("america")
  ) {
    return "america";
  }

  return "other";
}
