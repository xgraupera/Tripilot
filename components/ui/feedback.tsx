"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

type ToastVariant = "success" | "error" | "warning" | "info";

type ToastInput = {
  title: string;
  description?: string;
  variant?: ToastVariant;
};

type ToastItem = ToastInput & {
  id: string;
  variant: ToastVariant;
};

type ConfirmInput = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger";
};

type ConfirmItem = ConfirmInput & {
  resolve: (value: boolean) => void;
};

const toastEvent = "tripilot:toast";
const confirmEvent = "tripilot:confirm";

export function showToast(input: ToastInput) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(toastEvent, {
      detail: input,
    })
  );
}

export function confirmAction(input: ConfirmInput) {
  if (typeof window === "undefined") return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    window.dispatchEvent(
      new CustomEvent(confirmEvent, {
        detail: { ...input, resolve },
      })
    );
  });
}

export function FeedbackHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirm, setConfirm] = useState<ConfirmItem | null>(null);

  useEffect(() => {
    function onToast(event: Event) {
      const detail = (event as CustomEvent<ToastInput>).detail;
      const id = crypto.randomUUID();
      const item: ToastItem = {
        id,
        title: detail.title,
        description: detail.description,
        variant: detail.variant ?? "info",
      };

      setToasts((current) => [item, ...current].slice(0, 4));
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4200);
    }

    function onConfirm(event: Event) {
      setConfirm((event as CustomEvent<ConfirmItem>).detail);
    }

    window.addEventListener(toastEvent, onToast);
    window.addEventListener(confirmEvent, onConfirm);
    return () => {
      window.removeEventListener(toastEvent, onToast);
      window.removeEventListener(confirmEvent, onConfirm);
    };
  }, []);

  function resolveConfirm(value: boolean) {
    confirm?.resolve(value);
    setConfirm(null);
  }

  return (
    <>
      <div className="fixed right-4 top-4 z-[10000] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-3">
        {toasts.map((toast) => (
          <ToastCard
            key={toast.id}
            toast={toast}
            onDismiss={() =>
              setToasts((current) =>
                current.filter((item) => item.id !== toast.id)
              )
            }
          />
        ))}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm">
          <section className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-6 text-black shadow-[0_24px_80px_rgba(0,0,0,0.18)]">
            <button
              onClick={() => resolveConfirm(false)}
              className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:border-black hover:bg-zinc-50 hover:text-black"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  confirm.variant === "danger"
                    ? "bg-red-50 text-red-600"
                    : "bg-zinc-100 text-black"
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-extrabold tracking-tight">
                  {confirm.title}
                </h2>
                {confirm.description && (
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    {confirm.description}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={() => resolveConfirm(false)}
                className="h-11 rounded-full border border-zinc-300 bg-white px-5 text-sm font-semibold text-black transition hover:border-black"
              >
                {confirm.cancelLabel ?? "Cancel"}
              </button>
              <button
                onClick={() => resolveConfirm(true)}
                className={`h-11 rounded-full px-5 text-sm font-semibold text-white transition ${
                  confirm.variant === "danger"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-black hover:bg-zinc-800"
                }`}
              >
                {confirm.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: () => void;
}) {
  const Icon = useMemo(() => {
    if (toast.variant === "success") return CheckCircle2;
    if (toast.variant === "warning" || toast.variant === "error") {
      return AlertTriangle;
    }
    return Info;
  }, [toast.variant]);

  const tone =
    toast.variant === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : toast.variant === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-zinc-200 bg-white text-black";

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-4 shadow-xl ${tone}`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{toast.title}</p>
        {toast.description && (
          <p className="mt-1 text-sm leading-5 opacity-80">
            {toast.description}
          </p>
        )}
      </div>
      <button
        onClick={onDismiss}
        className="rounded-full p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
