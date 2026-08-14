import type { Metadata } from "next";
import SeoTravelGuidePage from "@/components/SeoTravelGuidePage";
import {
  getDynamicSeoGuideEntryByLocalizedSlug,
  seoGuideEntries,
} from "@/lib/seoGuides";
import {
  getSeoGuideAlternates,
  getSeoGuidePath,
  getSeoGuideSlug,
  type SeoLocale,
} from "@/lib/seoGuideRoutes";
import { notFound, redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ locale: string; seoGuideSlug: string }>;
};

const locales = ["en", "es"] as const satisfies readonly SeoLocale[];

function getLocale(locale: string): SeoLocale | null {
  return locale === "en" || locale === "es" ? locale : null;
}

export function generateStaticParams() {
  return seoGuideEntries.flatMap(({ guide }) =>
    locales.map((locale) => ({
      locale,
      seoGuideSlug: getSeoGuideSlug(locale, guide.slug),
    }))
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale: rawLocale, seoGuideSlug } = await params;
  const locale = getLocale(rawLocale);
  if (!locale) notFound();

  const entry = getDynamicSeoGuideEntryByLocalizedSlug(locale, seoGuideSlug);
  if (!entry) notFound();

  const canonical = getSeoGuidePath(locale, entry.guide.slug);

  return {
    title: entry.metadata[locale].title,
    description: entry.metadata[locale].description,
    robots: {
      index: true,
      follow: true,
    },
    alternates: {
      canonical,
      languages: getSeoGuideAlternates(entry.guide.slug),
    },
  };
}

export default async function DynamicSeoGuidePage({ params }: PageProps) {
  const { locale: rawLocale, seoGuideSlug } = await params;
  const locale = getLocale(rawLocale);
  if (!locale) notFound();

  const entry = getDynamicSeoGuideEntryByLocalizedSlug(locale, seoGuideSlug);
  if (!entry) notFound();

  const expectedSlug = getSeoGuideSlug(locale, entry.guide.slug);
  if (seoGuideSlug !== expectedSlug) {
    redirect(getSeoGuidePath(locale, entry.guide.slug));
  }

  return (
    <SeoTravelGuidePage
      guide={entry.guide}
      initialLocale={locale}
      includeFooter={false}
    />
  );
}
