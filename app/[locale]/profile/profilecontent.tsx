"use client";

import NavBar from "@/components/NavBar";
import { confirmAction, showToast } from "@/components/ui/feedback";
import { useSession } from "@/types/hooks/useSession";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import { signOut } from "next-auth/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CreditCard,
  Crown,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";

export default function ProfileContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.profilePage;

  const [name, setName] = useState("");
  const [password1, setPassword1] = useState("");
  const [password2, setPassword2] = useState("");
  const [saving, setSaving] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const handledStripeReturn = useRef(false);

  useEffect(() => {
    if (session?.user?.name) setName(session.user.name);
  }, [session]);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    const subscriptionStatus = searchParams.get("subscription");

    if (
      !session?.user?.id ||
      subscriptionStatus !== "success" ||
      !sessionId ||
      handledStripeReturn.current
    ) {
      return;
    }

    handledStripeReturn.current = true;

    async function confirmSubscription() {
      try {
        const res = await fetch("/api/pay/subscription/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });

        showToast({
          title: res.ok ? copy.premiumActivated : copy.subscriptionFailed,
          variant: res.ok ? "success" : "error",
        });
      } finally {
        router.replace(`/${locale}/profile`, { scroll: false });
        router.refresh();
      }
    }

    confirmSubscription();
  }, [copy.premiumActivated, copy.subscriptionFailed, locale, router, searchParams, session]);

  useEffect(() => {
    const subscriptionStatus = searchParams.get("subscription");

    if (
      subscriptionStatus !== "cancel_requested" ||
      handledStripeReturn.current
    ) {
      return;
    }

    handledStripeReturn.current = true;
    showToast({
      title: copy.cancelPremiumSuccess,
      description: copy.cancelPremiumDisabledHint,
      variant: "success",
    });
    router.replace(`/${locale}/profile`, { scroll: false });
    router.refresh();
  }, [
    copy.cancelPremiumDisabledHint,
    copy.cancelPremiumSuccess,
    locale,
    router,
    searchParams,
  ]);

  const userLabel = session?.user?.name || session?.user?.email || copy.profile;
  const initial = userLabel.charAt(0).toUpperCase();
  const isPremium = Boolean(session?.user?.isPremium);
  const subscriptionStatus = session?.user?.subscriptionStatus || null;
  const isSubscriptionCanceling = subscriptionStatus === "canceling";
  const isSubscriptionCanceled = subscriptionStatus === "canceled";

  const changesMade = useMemo(() => {
    if (!session) return false;
    const passwordChanged = password1.length > 0 || password2.length > 0;
    return name !== (session.user?.name || "") || passwordChanged;
  }, [name, password1, password2, session]);

  async function goPremium() {
    const res = await fetch("/api/pay/subscription", { method: "POST" });

    if (!res.ok) {
      console.error(await res.text());
      showToast({ title: copy.subscriptionFailed, variant: "error" });
      return;
    }

    const data = await res.json();

    if (!data.url) {
      console.error(data);
      showToast({ title: copy.noCheckoutUrl, variant: "error" });
      return;
    }

    window.location.href = data.url;
  }

  async function saveProfile() {
    if (!session?.user?.email) return;

    if (password1 !== password2) {
      showToast({ title: copy.passwordMismatch, variant: "warning" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: session.user.email,
          name,
          password: password1 || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || copy.profileError);

      showToast({ title: copy.profileUpdated, variant: "success" });
      setPassword1("");
      setPassword2("");
    } catch (err: any) {
      console.error(err);
      showToast({ title: err.message || copy.serverError, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function openBillingPortal() {
    const res = await fetch("/api/stripe/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    if (!res.ok) {
      console.error(await res.text());
      showToast({ title: copy.portalFailed, variant: "error" });
      return;
    }

    const data = await res.json();

    if (!data.url) {
      showToast({ title: copy.noPortalUrl, variant: "error" });
      return;
    }

    window.location.href = data.url;
  }

  async function cancelPremium() {
    const confirmed = await confirmAction({
      title: copy.cancelPremium,
      description: copy.cancelPremiumDescription,
      confirmLabel: copy.cancelPremium,
      cancelLabel: copy.keepPremium,
      variant: "danger",
    });

    if (!confirmed) return;

    setCanceling(true);
    try {
      const res = await fetch("/api/pay/subscription/cancel", {
        method: "POST",
      });

      if (!res.ok) {
        showToast({ title: copy.cancelPremiumFailed, variant: "error" });
        return;
      }

      const data = await res.json().catch(() => ({}));
      const periodEnd = Number(data.currentPeriodEnd);
      const periodDescription =
        Number.isFinite(periodEnd) && periodEnd > 0
          ? new Date(periodEnd * 1000).toLocaleDateString(
              locale === "es" ? "es-ES" : "en-US",
              { dateStyle: "medium" }
            )
          : null;

      showToast({
        title: copy.cancelPremiumSuccess,
        description: periodDescription
          ? `${copy.cancelPremiumDisabledHint} (${periodDescription})`
          : copy.cancelPremiumDisabledHint,
        variant: "success",
      });
      router.refresh();
    } catch {
      showToast({ title: copy.cancelPremiumFailed, variant: "error" });
    } finally {
      setCanceling(false);
    }
  }

  if (status === "loading") {
    return (
      <>
        <NavBar />
        <main className="min-h-screen bg-white px-6 pt-28 text-center text-black md:px-10">
          <p className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600 shadow-sm">
            {copy.loading}
          </p>
        </main>
      </>
    );
  }

  if (!session) {
    return (
      <>
        <NavBar />
        <main className="min-h-screen bg-white px-6 pt-28 text-center text-black md:px-10">
          <section className="mx-auto max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-extrabold">{copy.needLogin}</h1>
            <button
              onClick={() => router.push(`/${locale}/login`)}
              className="mt-6 h-11 rounded-full bg-[#073447] px-5 text-sm font-semibold text-white transition hover:bg-[#0b5366]"
            >
              {copy.goLogin}
            </button>
          </section>
        </main>
      </>
    );
  }

  return (
    <>
      <NavBar />
      <main className="min-h-screen bg-white px-6 pt-28 pb-16 text-black md:px-10">
        <section className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.22em] text-[#0e7490]">
                Tripilot
              </p>
              <h1 className="text-4xl font-extrabold tracking-tight">
                {copy.title}
              </h1>
              <p className="mt-3 max-w-2xl text-lg leading-8 text-zinc-600">
                {copy.intro}
              </p>
            </div>
            <button
              onClick={() => router.push(`/${locale}/dashboard`)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#c9e6ed] bg-white px-5 text-sm font-semibold text-[#073447] transition hover:border-[#0e7490]"
            >
              <ArrowLeft className="h-4 w-4" />
              {copy.backDashboard}
            </button>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[0.75fr_1.25fr]">
            <aside className="rounded-3xl border border-[#d8edf3] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#073447] text-2xl font-extrabold text-white">
                  {initial}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-extrabold">
                    {userLabel}
                  </h2>
                  <p className="truncate text-sm text-zinc-500">
                    {session.user?.email}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-3">
                <StatusRow
                  icon={Mail}
                  label={copy.email}
                  value={session.user?.email || "-"}
                />
                <StatusRow
                  icon={ShieldCheck}
                  label={copy.accountStatus}
                  value={isPremium ? copy.premiumActive : copy.standardPlan}
                />
              </div>

              <button
                onClick={() => signOut({ callbackUrl: `/${locale}` })}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#c9e6ed] bg-white px-5 text-sm font-semibold text-[#073447] transition hover:border-[#0e7490]"
              >
                <LogOut className="h-4 w-4" />
                {copy.logout}
              </button>
            </aside>

            <div className="space-y-6">
              <section className="rounded-3xl border border-[#d8edf3] bg-white p-6 shadow-sm">
                <div className="mb-6 flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-[#e6f7fb] text-[#073447]">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-extrabold">
                      {copy.personalDetails}
                    </h2>
                    <p className="text-sm text-zinc-500">
                      {copy.personalDetailsHint}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label={copy.email}
                    value={session.user?.email || ""}
                    disabled
                  />
                  <Field
                    label={copy.name}
                    value={name}
                    onChange={setName}
                    placeholder={copy.namePlaceholder}
                  />
                  <Field
                    label={copy.newPassword}
                    type="password"
                    value={password1}
                    onChange={setPassword1}
                    placeholder={copy.passwordPlaceholder}
                  />
                  <Field
                    label={copy.confirmPassword}
                    type="password"
                    value={password2}
                    onChange={setPassword2}
                    placeholder={copy.confirmPasswordPlaceholder}
                  />
                </div>

                <button
                  onClick={saveProfile}
                  disabled={!changesMade || saving}
                  className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#073447] px-5 text-sm font-semibold text-white transition hover:bg-[#0b5366] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? copy.saving : copy.saveChanges}
                </button>
              </section>

              <section className="rounded-3xl border border-[#d8edf3] bg-white p-6 shadow-sm">
                <div className="mb-6 flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-[#e6f7fb] text-[#073447]">
                    <Crown className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-extrabold">
                      {copy.subscription}
                    </h2>
                    <p className="text-sm text-zinc-500">
                      {copy.subscriptionHint}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#c9e6ed] bg-[#f1fbfd] p-4">
                  <p className="text-sm font-semibold text-zinc-500">
                    {copy.currentPlan}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {isSubscriptionCanceling
                      ? copy.premiumCancelRequested
                      : isSubscriptionCanceled
                        ? copy.premiumCanceled
                        : isPremium
                          ? copy.premiumActive
                          : copy.standardPlan}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-zinc-500">
                    {isPremium ? copy.premiumPrice : copy.standardPrice}
                  </p>
                </div>

                <div className="mt-4">
                  {!isPremium && (
                    <button
                      onClick={goPremium}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#073447] px-5 text-sm font-semibold text-white transition hover:bg-[#0b5366]"
                    >
                      <Crown className="h-4 w-4" />
                      {copy.upgrade}
                    </button>
                  )}

                  {isPremium && (
                    <div className="grid gap-3">
                      <button
                        onClick={openBillingPortal}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#073447] px-5 text-sm font-semibold text-white transition hover:bg-[#0b5366]"
                      >
                        <CreditCard className="h-4 w-4" />
                        {copy.manageSubscription}
                      </button>
                      <button
                        onClick={cancelPremium}
                        disabled={canceling || isSubscriptionCanceling || isSubscriptionCanceled}
                        className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#c9e6ed] bg-white px-5 text-sm font-semibold text-[#073447] transition hover:border-[#0e7490] disabled:opacity-60"
                      >
                        {canceling
                          ? copy.cancelingPremium
                          : isSubscriptionCanceling
                            ? copy.premiumCancelRequested
                            : isSubscriptionCanceled
                              ? copy.premiumCanceled
                              : copy.cancelPremium}
                      </button>
                    </div>
                  )}
                  <p className="mt-3 text-xs leading-5 text-zinc-500">
                    {isSubscriptionCanceling
                      ? copy.cancelPremiumDisabledHint
                      : isPremium
                      ? copy.manageSubscriptionHint
                      : copy.upgradeHint}
                  </p>
                </div>
              </section>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">
        {label}
      </span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange?.(event.target.value)}
        className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-[#0e7490] focus:bg-white disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
      />
    </label>
  );
}

function StatusRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="grid grid-cols-[36px_1fr] gap-3 rounded-2xl border border-[#d8edf3] bg-[#f8fdff] p-3">
      <div className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#073447]">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {label}
        </p>
        <p className="truncate text-sm font-bold text-[#073447]">{value}</p>
      </div>
    </div>
  );
}
