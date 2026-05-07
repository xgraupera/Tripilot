"use client";

import type { FormEvent, ReactNode } from "react";
import { useParams } from "next/navigation";
import { Mail, MessageCircle } from "lucide-react";
import PublicPageFrame from "@/components/PublicPageFrame";
import { showToast } from "@/components/ui/feedback";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

export default function ContactPage() {
  const params = useParams();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        email: formData.get("email"),
        message: formData.get("message"),
      }),
    });

    const data = await res.json().catch(() => ({}));
    showToast({
      title: data.message || data.error || t.contactpage.send,
      variant: res.ok ? "success" : "error",
    });

    if (res.ok) form.reset();
  }

  return (
    <PublicPageFrame
      eyebrow={t.contact}
      title={t.contactpage.title}
      intro={t.contactpage.intro}
      aside={
        <div>
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-black">
            <Mail className="h-5 w-5" />
          </div>
          <h2 className="mt-6 text-2xl font-extrabold">
            {t.contactpage.direct}
          </h2>
          <a
            href="mailto:tripilotapp@gmail.com"
            className="mt-4 block break-all text-sm font-semibold text-white underline decoration-zinc-500 underline-offset-4"
          >
            tripilotapp@gmail.com
          </a>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="grid gap-4">
        <Field label={t.contactpage.name}>
          <input
            name="name"
            required
            placeholder={t.contactpage.namePlaceholder}
            className="h-12 w-full rounded-2xl border border-zinc-300 bg-zinc-50 px-4 text-sm outline-none transition focus:border-black focus:bg-white"
          />
        </Field>

        <Field label={t.contactpage.email}>
          <input
            name="email"
            type="email"
            required
            placeholder={t.contactpage.emailPlaceholder}
            className="h-12 w-full rounded-2xl border border-zinc-300 bg-zinc-50 px-4 text-sm outline-none transition focus:border-black focus:bg-white"
          />
        </Field>

        <Field label={t.contactpage.message}>
          <textarea
            name="message"
            required
            placeholder={t.contactpage.messagePlaceholder}
            className="min-h-36 w-full resize-y rounded-2xl border border-zinc-300 bg-zinc-50 px-4 py-3 text-sm outline-none transition focus:border-black focus:bg-white"
          />
        </Field>

        <button className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition hover:bg-zinc-800">
          <MessageCircle className="h-4 w-4" />
          {t.contactpage.send}
        </button>
      </form>
    </PublicPageFrame>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-zinc-700">
      {label}
      {children}
    </label>
  );
}
