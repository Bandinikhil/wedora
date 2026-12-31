"use client";
import Link from "next/link";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { Account } from "@/features/weddings/account";
import { Avatar, Brand, Icon } from "@/features/weddings/shared";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { daysUntil, formatDate, weddingClock, type Profile } from "@/lib/wedding";
import type { DashboardData } from "@/server/modules/dashboard/service";

type Wedding = DashboardData["wedding"];
type Page = Exclude<(typeof groups)[number][number], string>[1];
export function useWeddingClock(initial: ReturnType<typeof weddingClock>) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const tick = () => setNow(weddingClock());
    tick();
    const timer = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return now;
}
const groups = [
  [
    "Planning",
    ["dashboard", "Overview", "/dashboard"],
    ["celebration", "Celebrations", "/events"],
    ["group", "Guests & RSVP", "/guests"],
    ["checklist", "Tasks", "/tasks"],
    ["shopping_bag", "Shopping", "/shopping"],
    ["account_balance_wallet", "Budget & Expenses", "/expenses"],
    ["storefront", "Vendors", "/vendors"],
  ],
  [
    "Wedding experience",
    ["mail", "Invitations", "/invitations"],
    ["photo_library", "Gallery", "/gallery"],
    ["folder", "Documents", "/documents"],
  ],
  [
    "Workspace",
    ["manage_accounts", "Family & Members", "/settings/members"],
    ["settings", "Settings", "/settings"],
  ],
] as const;
type Shell = { profile: Profile; wedding: Wedding; today: string; page: Page };

function Sidebar({ profile, wedding, today, page, hide }: Shell & { hide?: () => void }) {
  const days = daysUntil(wedding.date, today);
  return (
    <div className="flex h-full flex-col gap-5 border-r border-outline bg-warm-surface p-4 wrap-anywhere">
      <div className="flex items-center justify-between">
        <div>
          <Brand small />
          <p className="mt-1 text-label-md text-on-surface-muted">Plan Your Wedding Together</p>
        </div>
        {hide && (
          <button className="focus-ring size-11" aria-label="Close menu" onClick={hide}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="rounded-md border border-outline bg-surface p-3">
          <p className="font-display text-headline-md">{wedding.name}</p>
          <p className="mt-1 text-label-md text-on-surface-muted">
            {formatDate(wedding.date)}
            {days !== null &&
              days >= 0 &&
              (days === 0 ? " · Today" : " · " + days + (days === 1 ? " day left" : " days left"))}
          </p>
        </div>
        <nav aria-label="Workspace">
          {groups.map(([group, ...items]) => (
            <div key={group} className="mt-5">
              <p className="mb-1 px-3 text-label-sm font-semibold tracking-widest text-on-surface-muted uppercase">
                {group}
              </p>
              {items.map((item) => {
                const [icon, label, href] = item;
                if (label === "Settings" && wedding.role !== "admin") return null;
                const cls = "flex items-center gap-3 px-3 rounded-control text-label-lg ";
                return href ? (
                  <Link
                    key={label}
                    onClick={hide}
                    aria-current={page === label ? "page" : undefined}
                    href={href}
                    className={
                      cls +
                      "focus-ring min-h-control hover:bg-surface aria-[current=page]:bg-sage-tint aria-[current=page]:text-primary-hover"
                    }
                  >
                    <Icon name={icon} />
                    {label}
                  </Link>
                ) : (
                  <span
                    key={label}
                    aria-disabled="true"
                    title="Coming soon"
                    className={cls + "min-h-9 text-on-surface-muted"}
                  >
                    <Icon name={icon} />
                    {label}
                    <span className="sr-only"> coming soon</span>
                  </span>
                );
              })}
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-outline pt-3">
        {hide ? (
          <div className="flex items-center gap-2">
            <Avatar name={profile.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate">{profile.name}</p>
              <p className="text-label-md capitalize">{wedding.role}</p>
            </div>
            <SignOutButton plain />
          </div>
        ) : (
          <Account sidebar profile={profile} role={wedding.role} />
        )}
      </div>
    </div>
  );
}

export function Workspace({
  children,
  actions,
  detail,
  ...shell
}: Shell & { children: ReactNode; actions?: ReactNode; detail?: string }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const { profile, wedding, page } = shell;
  return (
    <div className="min-h-dvh wrap-anywhere lg:pl-sidebar">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-sidebar lg:block">
        <Sidebar {...shell} />
      </aside>
      <dialog
        aria-label="Workspace menu"
        ref={drawer}
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
        className="m-0 h-dvh max-h-none w-80 max-w-[92vw] bg-warm-surface text-on-surface backdrop:bg-on-surface/40"
      >
        <Sidebar {...shell} hide={() => drawer.current?.close()} />
      </dialog>
      <header className="border-b border-outline bg-surface">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 px-4 py-3 max-[360px]:px-2 lg:flex-nowrap lg:px-8 lg:py-4">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              className="focus-ring grid size-11 place-items-center rounded-control border border-outline bg-canvas"
              aria-label="Open menu"
              onClick={() => drawer.current?.showModal()}
            >
              <Icon name="menu" size={22} />
            </button>
            <Brand small />
          </div>
          <nav
            aria-label="Breadcrumb"
            className={
              "hidden min-w-0 items-center gap-3 text-label-lg lg:flex" +
              (page === "Guests & RSVP" ? " min-h-control" : "")
            }
          >
            {page !== "Overview" && (
              <>
                <Link className="focus-ring text-on-surface-muted" href="/dashboard">
                  Overview
                </Link>
                <span>/</span>
              </>
            )}
            {detail ? (
              <>
                <Link
                  href={page === "Vendors" ? "/vendors" : "/events"}
                  className="focus-ring text-on-surface-muted"
                >
                  {page}
                </Link>
                <span>/</span>
                <span className="truncate">{detail}</span>
              </>
            ) : (
              page
            )}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {page === "Overview" && (
              <div className="lg:hidden">
                <Account profile={profile} role={wedding.role} />
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-[1160px] flex-col gap-5 px-4 py-6 sm:gap-6 lg:p-8">{children}</main>
    </div>
  );
}
