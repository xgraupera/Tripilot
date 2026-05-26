"use client";

import { FormEvent, useEffect, useState } from "react";
import NavBar from "@/components/NavBar";
import { getSession, signIn, useSession } from "next-auth/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import { identifyUser, trackEvent } from "@/lib/analytics";

type AuthMode = "login" | "register" | "recover";

export default function LoginPage() {
  return (
    <SessionProvider>
      <LoginContent />
    </SessionProvider>
  );
}

function LoginContent() {
  const params = useParams<{ locale: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status } = useSession();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;
  const copy = t.auth;

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"ok" | "error" | "info">(
    "info"
  );
  const [loading, setLoading] = useState(false);

  function withLocale(path: string) {
    if (!path.startsWith("/")) path = "/" + path;
    return `/${locale}${path}`;
  }

  const safeCallbackUrl = (() => {
    const callbackUrl = searchParams.get("callbackUrl");
    if (
      callbackUrl &&
      callbackUrl.startsWith(`/${locale}/`) &&
      !callbackUrl.startsWith(`/${locale}/login`)
    ) {
      return callbackUrl;
    }
    return withLocale("/dashboard");
  })();

  useEffect(() => {
    if (status === "authenticated") {
      window.location.assign(safeCallbackUrl);
    }
  }, [safeCallbackUrl, status]);

  function setModeAndClear(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setPassword("");
    setConfirmPassword("");
  }

  async function loginUser() {
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl: safeCallbackUrl,
    });

    if (result?.error || !result?.ok) {
      setMessageType("error");
      setMessage(copy.messages.invalidCredentials);
      return false;
    }

    let session = await getSession();
    if (!session?.user) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      session = await getSession();
    }

    const userEmail = session?.user?.email;
    if (userEmail) {
      identifyUser(userEmail, { locale, source: "credentials_login" });
    }
    trackEvent("user_logged_in", { locale, source: "credentials" });

    setMessageType("ok");
    setMessage(copy.messages.loginSuccess);
    router.refresh();
    window.location.assign(result.url || safeCallbackUrl);
    router.refresh();
    return true;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      if (!email.trim()) {
        setMessageType("error");
        setMessage(copy.messages.emailRequired);
        return;
      }

      if (mode !== "recover" && password.length < 6) {
        setMessageType("error");
        setMessage(copy.messages.passwordMin);
        return;
      }

      if (mode === "register") {
        trackEvent("signup_clicked", {
          locale,
          source: "register_form_submit",
        });

        if (password !== confirmPassword) {
          setMessageType("error");
          setMessage(copy.messages.passwordMismatch);
          return;
        }

        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setMessageType("error");
          setMessage(data.error || copy.messages.registerFailed);
          return;
        }

        identifyUser(email.trim(), { locale, source: "register_form_submit" });
        trackEvent("signup_completed", {
          locale,
          source: "register_form_submit",
        });
        await loginUser();
        return;
      }

      if (mode === "recover") {
        const res = await fetch("/api/recover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), locale }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setMessageType("error");
          setMessage(data.error || copy.messages.recoverFailed);
        } else {
          setMessageType("ok");
          setMessage(copy.messages.recoverSent.replace("{{email}}", email));
        }
        return;
      }

      await loginUser();
    } catch (err) {
      console.error(err);
      setMessageType("error");
      setMessage(copy.messages.genericError);
    } finally {
      setLoading(false);
    }
  }

  const title =
    mode === "login"
      ? copy.loginTitle
      : mode === "register"
        ? copy.registerTitle
        : copy.recoverTitle;

  return (
    <>
      <NavBar />
      <main className="bg-zinc-50 px-6 pt-24 pb-8 text-black">
        <section className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-5 text-left">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">
              {copy.eyebrow}
            </p>
            <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">
              {copy.title}
            </h1>
            <p className="max-w-lg text-lg leading-8 text-zinc-600">
              {copy.subtitle}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-7 shadow-sm">
            <h2 className="mb-6 text-center text-2xl font-bold text-black">
              {title}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-left">
                <span className="mb-1 block text-sm font-medium text-zinc-700">
                  {copy.email}
                </span>
                <input
                  type="email"
                  placeholder={copy.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-md border border-zinc-300 px-3 outline-none transition focus:border-black"
                  autoComplete="email"
                  required
                />
              </label>

              {mode !== "recover" && (
                <label className="block text-left">
                  <span className="mb-1 block text-sm font-medium text-zinc-700">
                    {copy.password}
                  </span>
                  <input
                    type="password"
                    placeholder={copy.passwordPlaceholder}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full rounded-md border border-zinc-300 px-3 outline-none transition focus:border-black"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                  />
                </label>
              )}

              {mode === "register" && (
                <label className="block text-left">
                  <span className="mb-1 block text-sm font-medium text-zinc-700">
                    {copy.confirmPassword}
                  </span>
                  <input
                    type="password"
                    placeholder={copy.confirmPasswordPlaceholder}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-11 w-full rounded-md border border-zinc-300 px-3 outline-none transition focus:border-black"
                    autoComplete="new-password"
                    required
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full rounded-full bg-black font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? copy.processing
                  : mode === "login"
                    ? copy.loginButton
                    : mode === "register"
                      ? copy.registerButton
                      : copy.recoverButton}
              </button>
            </form>

            {message && (
              <p
                className={`mt-4 rounded-md px-3 py-2 text-center text-sm font-medium ${
                  messageType === "ok"
                    ? "bg-green-50 text-green-700"
                    : messageType === "error"
                      ? "bg-red-50 text-red-700"
                      : "bg-zinc-100 text-zinc-700"
                }`}
              >
                {message}
              </p>
            )}

            <div className="mt-6 space-y-2 text-center text-sm text-zinc-600">
              {mode === "login" && (
                <>
                  <p>
                    {copy.noAccount}{" "}
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent("signup_clicked", {
                          locale,
                          source: "login_switch_to_register",
                        });
                        setModeAndClear("register");
                      }}
                      className="font-semibold text-black underline-offset-4 hover:underline"
                    >
                      {copy.signUpLink}
                    </button>
                  </p>
                  <p>
                    {copy.forgotPassword}{" "}
                    <button
                      type="button"
                      onClick={() => setModeAndClear("recover")}
                      className="font-semibold text-black underline-offset-4 hover:underline"
                    >
                      {copy.recoverLink}
                    </button>
                  </p>
                </>
              )}
              {mode === "register" && (
                <p>
                  {copy.hasAccount}{" "}
                  <button
                    type="button"
                    onClick={() => setModeAndClear("login")}
                    className="font-semibold text-black underline-offset-4 hover:underline"
                  >
                    {copy.loginLink}
                  </button>
                </p>
              )}
              {mode === "recover" && (
                <p>
                  {copy.rememberedPassword}{" "}
                  <button
                    type="button"
                    onClick={() => setModeAndClear("login")}
                    className="font-semibold text-black underline-offset-4 hover:underline"
                  >
                    {copy.backToLogin}
                  </button>
                </p>
              )}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
