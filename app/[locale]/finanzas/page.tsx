import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { financeUser } from "@/lib/finance/access";
import FinanceApp from "@/components/finance/FinanceApp";
import { localFinance } from "@/lib/finance/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mis finanzas · Tripilot", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

export default async function FinancesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await financeUser();
  if (!user) redirect(`/${locale}/login?callbackUrl=${encodeURIComponent(`/${locale}/finanzas`)}`);
  return <FinanceApp userId={user.id} userName={user.name || user.email.split("@")[0]} locale={locale} local={localFinance} />;
}
