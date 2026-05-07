"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import NavBar from "@/components/NavBar";

type PublicPageFrameProps = {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  aside?: ReactNode;
};

export default function PublicPageFrame({
  eyebrow,
  title,
  intro,
  children,
  aside,
}: PublicPageFrameProps) {
  return (
    <SessionProvider>
      <NavBar />
      <main className="min-h-screen bg-zinc-50 px-4 pb-16 pt-28 text-black sm:px-6 lg:px-10">
        <section className="mx-auto max-w-7xl">
          <div className="grid gap-8 lg:grid-cols-[0.85fr_0.45fr] lg:items-start">
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 lg:p-10">
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.22em] text-zinc-500">
                {eyebrow}
              </p>
              <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-black sm:text-5xl">
                {title}
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-8 text-zinc-600 sm:text-lg">
                {intro}
              </p>
              <div className="mt-8">{children}</div>
            </div>

            {aside && (
              <aside className="rounded-3xl border border-zinc-200 bg-black p-6 text-white shadow-sm lg:sticky lg:top-28">
                {aside}
              </aside>
            )}
          </div>
        </section>
      </main>
    </SessionProvider>
  );
}
