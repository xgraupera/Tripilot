"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = pathname?.split("/").filter(Boolean)[0] === "en" ? "en" : "es";
  const copy =
    locale === "es"
      ? {
          title: "Algo no ha cargado bien",
          body: "Hemos registrado el error para revisarlo. Puedes intentarlo de nuevo sin perder la sesion.",
          retry: "Reintentar",
          dashboard: "Ir al dashboard",
        }
      : {
          title: "Something did not load correctly",
          body: "We logged the error for review. You can try again without losing your session.",
          retry: "Try again",
          dashboard: "Go to dashboard",
        };

  useEffect(() => {
    fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message,
        stack: error.stack,
        path: pathname,
        metadata: { digest: error.digest },
      }),
    }).catch(() => {});
  }, [error, pathname]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-zinc-50 px-4 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold text-black">
          {copy.title}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-zinc-600">
          {copy.body}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800"
          >
            <RotateCcw className="h-4 w-4" />
            {copy.retry}
          </button>
          <a
            href={`/${locale}/dashboard`}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-zinc-300 bg-white px-5 text-sm font-semibold text-black transition hover:border-black"
          >
            {copy.dashboard}
          </a>
        </div>
      </section>
    </main>
  );
}
