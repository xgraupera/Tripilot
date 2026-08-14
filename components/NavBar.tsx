"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import {
  Home,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Plus,
  ReceiptText,
  TicketCheck,
  User,
  WalletCards,
  X,
} from "lucide-react";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";

interface NavBarProps {
  tripId?: string;
}

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
};

export default function NavBar({ tripId }: NavBarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const segments = pathname?.split("/") || [];
  const locale = segments[1] === "es" ? "es" : "en";
  const t = locale === "es" ? es : en;

  function withLocale(path: string) {
    if (!path.startsWith("/")) path = "/" + path;
    return `/${locale}${path}`;
  }

  const primaryTripLinks: NavItem[] = tripId
    ? [
        {
          href: withLocale(`/dashboard/trip/${tripId}/main`),
          label: t.main,
          icon: Home,
        },
        {
          href: withLocale(`/dashboard/trip/${tripId}/budget`),
          label: t.budget,
          icon: WalletCards,
        },
      ]
    : [];

  const secondaryTripLinks: NavItem[] = tripId
    ? [
        {
          href: withLocale(`/dashboard/trip/${tripId}/reservations`),
          label: t.reservations,
          icon: TicketCheck,
        },
        {
          href: withLocale(`/dashboard/trip/${tripId}/expenses`),
          label: t.expenses,
          icon: ReceiptText,
        },
      ]
    : [];

  const desktopTripLinks = [...primaryTripLinks, ...secondaryTripLinks];

  const userLabel =
    session?.user?.name || session?.user?.email?.split("@")[0] || t.profile;
  const initial = userLabel.charAt(0).toUpperCase();

  const isActive = (href: string) => pathname === href;

  function closeMenus() {
    setProfileOpen(false);
    setMoreOpen(false);
  }

  return (
    <>
      <nav className="fixed left-0 top-0 z-50 w-full px-4 pt-4 md:px-8">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 rounded-3xl border border-zinc-200 bg-white/95 px-3 text-black shadow-sm backdrop-blur md:px-4">
          <Link
            href={withLocale("/dashboard")}
            onClick={closeMenus}
            className="flex min-w-0 items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-zinc-50"
          >
            <img
              src="/icon_blue.png"
              alt="Tripilot"
              className="h-8 w-8 shrink-0"
            />
            <div className="block min-w-0">
              <p className=" text-lg font-extrabold leading-4">
                Tripilot
              </p>
              
            </div>
          </Link>

          {desktopTripLinks.length > 0 && (
            <div className="mx-auto hidden items-center gap-1 rounded-full bg-zinc-100 p-1 md:flex">
              {desktopTripLinks.map((link) => (
                <NavPill
                  key={link.href}
                  item={link}
                  active={isActive(link.href)}
                  onClick={closeMenus}
                />
              ))}
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            {tripId && (
              <Link
                href={`${withLocale(`/dashboard/trip/${tripId}/expenses`)}?addExpense=1`}
                onClick={closeMenus}
                className="hidden h-10 items-center justify-center gap-2 rounded-full bg-[#073447] px-4 text-sm font-semibold text-white transition hover:bg-[#0b5366] lg:inline-flex"
              >
                <Plus className="h-4 w-4" />
                {t.expensespage.addExpense}
              </Link>
            )}

            <Link
              href={withLocale("/dashboard")}
              onClick={closeMenus}
              className="hidden h-10 items-center justify-center rounded-full border border-zinc-200 px-4 text-sm font-semibold text-zinc-600 transition hover:border-black hover:text-black md:inline-flex"
            >
              <LayoutDashboard className="mr-2 h-4 w-4" />
              {t.dashboard}
            </Link>

            {session?.user?.email && (
              <div className="relative">
                <button
                  onClick={() => {
                    setProfileOpen((open) => !open);
                    setMoreOpen(false);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#073447] text-sm font-extrabold text-white transition hover:bg-[#0b5366]"
                  aria-label={t.profile}
                >
                  {initial}
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-3 w-56 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-2 text-black shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-bold">{userLabel}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {session.user.email}
                      </p>
                    </div>
                    <div className="my-1 border-t border-zinc-100" />
                    <MenuLink
                      href={withLocale("/profile")}
                      icon={User}
                      label={t.profile}
                      onClick={closeMenus}
                    />
                    <button
                      onClick={() => signOut({ callbackUrl: `/${locale}` })}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 hover:text-black"
                    >
                      <LogOut className="h-4 w-4" />
                      {t.logout}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>

      {primaryTripLinks.length > 0 && (
        <nav className="fixed bottom-4 left-4 right-4 z-50 pb-[env(safe-area-inset-bottom)] md:hidden">
          <div className="mx-auto grid max-w-md grid-cols-3 items-center gap-1 rounded-3xl border border-zinc-200 bg-white p-2 text-black [box-shadow:none]">
            {primaryTripLinks.map((link) => (
              <MobileNavItem
                key={link.href}
                item={link}
                active={isActive(link.href)}
                onClick={closeMenus}
              />
            ))}
            <div className="relative">
              <button
                onClick={() => {
                  setMoreOpen((open) => !open);
                  setProfileOpen(false);
                }}
                className={`flex h-12 w-full flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition ${
                  moreOpen
                    ? "bg-[#073447] text-white"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-black"
                }`}
              >
                {moreOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <MoreHorizontal className="h-4 w-4" />
                )}
                {t.more}
              </button>

              {moreOpen && (
                <div className="absolute bottom-16 right-0 w-60 rounded-2xl border border-zinc-200 bg-white p-2 text-black shadow-[0_18px_60px_rgba(0,0,0,0.14)]">
                  {tripId && (
                    <MenuLink
                      href={`${withLocale(`/dashboard/trip/${tripId}/expenses`)}?addExpense=1`}
                      icon={Plus}
                      label={t.expensespage.addExpense}
                      onClick={closeMenus}
                    />
                  )}
                  {secondaryTripLinks.map((link) => (
                    <MenuLink
                      key={link.href}
                      href={link.href}
                      icon={link.icon}
                      label={link.label}
                      active={isActive(link.href)}
                      onClick={closeMenus}
                    />
                  ))}
                  <div className="my-1 border-t border-zinc-100" />
                  <MenuLink
                    href={withLocale("/profile")}
                    icon={User}
                    label={t.profile}
                    onClick={closeMenus}
                  />
                  <button
                    onClick={() => signOut({ callbackUrl: `/${locale}` })}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 hover:text-black"
                  >
                    <LogOut className="h-4 w-4" />
                    {t.logout}
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>
      )}
    </>
  );
}

function NavPill({
  item,
  active,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition ${
        active
          ? "bg-[#073447] text-white shadow-sm"
          : "text-zinc-600 hover:bg-white hover:text-black"
      }`}
    >
      <Icon className="h-4 w-4" />
      {item.label}
    </Link>
  );
}

function MobileNavItem({
  item,
  active,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`flex h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition ${
        active
          ? "bg-[#073447] text-white"
          : "text-zinc-500 hover:bg-zinc-100 hover:text-black"
      }`}
    >
      <Icon className="h-4 w-4" />
      <span className="max-w-full truncate px-1">{item.label}</span>
    </Link>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  active = false,
  onClick,
}: {
  href: string;
  icon: typeof Home;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
        active
          ? "bg-[#073447] text-white"
          : "text-zinc-700 hover:bg-zinc-100 hover:text-black"
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
}
