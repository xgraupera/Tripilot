"use client";

import { useParams } from "next/navigation";
import { Bot, Gauge, WalletCards } from "lucide-react";
import PublicPageFrame from "@/components/PublicPageFrame";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

export default function AboutPage() {
  const params = useParams();
  const locale = params?.locale === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;

  const cards = [
    {
      icon: WalletCards,
      title: t.how.steps.one.title,
      text: t.how.steps.one.desc,
    },
    {
      icon: Gauge,
      title: t.how.steps.two.title,
      text: t.how.steps.two.desc,
    },
    {
      icon: Bot,
      title: t.how.steps.three.title,
      text: t.how.steps.three.desc,
    },
  ];

  return (
    <PublicPageFrame
      eyebrow={t.aboutUs}
      title={t.aboutpage.title}
      intro={t.aboutpage.p1}
      aside={
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-zinc-400">
            Tripilot
          </p>
          <p className="mt-4 text-2xl font-extrabold leading-tight">
            {t.hero.subheadline}
          </p>
          <p className="mt-4 text-sm leading-7 text-zinc-300">
            {t.hero.subheadline3}
          </p>
        </div>
      }
    >
      <div className="space-y-5 text-base leading-8 text-zinc-700">
        <p>{t.aboutpage.p2}</p>
        <p>{t.aboutpage.p3}</p>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <article
            key={card.title}
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5"
          >
            <card.icon className="mb-5 h-5 w-5 text-black" />
            <h2 className="text-lg font-bold text-black">{card.title}</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              {card.text}
            </p>
          </article>
        ))}
      </div>
    </PublicPageFrame>
  );
}
