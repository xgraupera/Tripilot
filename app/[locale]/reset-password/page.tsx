"use client";

import { FormEvent, Suspense, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import NavBar from "@/components/NavBar";
import { SessionProvider } from "next-auth/react";
import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const routeParams = useParams<{ locale: string }>();
  const router = useRouter();
  const locale = routeParams?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.resetPassword;
  const email = searchParams.get("email");

  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"ok" | "error" | "info">(
    "info"
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("");

    if (!email) return;
    if (password.length < 6) {
      setStatusType("error");
      setStatus(copy.passwordMin);
      return;
    }

    setLoading(true);
    setStatusType("info");
    setStatus(copy.processing);

    try {
      const res = await fetch("/api/recover/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusType("ok");
        setStatus(copy.success);
        setPassword("");
        setTimeout(() => router.replace(`/${locale}/login`), 900);
      } else {
        setStatusType("error");
        setStatus(data.error || copy.error);
      }
    } catch (error) {
      setStatusType("error");
      setStatus(copy.serverError);
    } finally {
      setLoading(false);
    }
  }

  if (!email) {
    return (
      <main className="min-h-screen bg-zinc-50 px-6 pt-28 pb-16 text-black md:px-10">
        <section className="mx-auto max-w-md rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-black text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <h1 className="mb-2 text-2xl font-extrabold text-black">
            {copy.invalidTitle}
          </h1>
          <p className="leading-7 text-zinc-600">{copy.invalidText}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-50 px-6 pt-28 pb-16 text-black md:px-10">
      <section className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <aside className="rounded-3xl border border-zinc-200 bg-black p-8 text-white shadow-sm">
          <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-white text-black">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight">
            {copy.title}
          </h1>
          <p className="mt-4 text-sm leading-6 text-zinc-300">
            {copy.subtitle}
          </p>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/10 p-4 text-sm leading-6 text-zinc-200">
            {copy.securityNote}
          </div>
        </aside>

        <section className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-zinc-100">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold">
                {copy.formTitle}
              </h2>
              <p className="text-sm text-zinc-500">{email}</p>
            </div>
          </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-zinc-700">
              {copy.newPassword}
            </span>
            <input
              type="password"
              placeholder={copy.placeholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 outline-none transition focus:border-black focus:bg-white"
              autoComplete="new-password"
              required
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-black font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? copy.processing : copy.button}
          </button>
        </form>

        {status && (
          <p
            className={`mt-4 rounded-md px-3 py-2 text-center text-sm font-medium ${
              statusType === "ok"
                ? "bg-green-50 text-green-700"
                : statusType === "error"
                  ? "bg-red-50 text-red-700"
                  : "bg-zinc-100 text-zinc-700"
            }`}
          >
            {status}
          </p>
        )}
        </section>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  const routeParams = useParams<{ locale: string }>();
  const locale = routeParams?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;

  return (
    <SessionProvider>
      <NavBar />
      <Suspense
        fallback={
          <p className="mx-auto mt-28 max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center text-zinc-500 shadow-sm">
            {t.resetPassword.loading}
          </p>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </SessionProvider>
  );
}
