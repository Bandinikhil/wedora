"use client";
import Link from "next/link";
import { Logo } from "@/features/brand/logo";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { DashboardData } from "@/server/modules/dashboard/service";
import type { Profile } from "@/lib/wedding";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { Avatar, Badge, Brand, Icon, panel, secondary } from "@/features/weddings/shared";
import { invitationStatus, MemberDialog, type MemberAction } from "./actions";

const groups = [
  ["Overview", ["dashboard", "Dashboard", "/dashboard"], ["event", "Events", "/dashboard#celebrations"]],
  ["Planning", ["group", "Guests & RSVP"], ["checklist", "Tasks"], ["shopping_bag", "Shopping"]],
  ["Finance & suppliers", ["account_balance_wallet", "Budget & Expenses"], ["storefront", "Vendors"]],
  [
    "Settings",
    ["manage_accounts", "Members", "/settings/members"],
    ["settings", "Wedding Settings", "/dashboard?edit=1"],
  ],
] as const;

type Props = { profile: Profile; data: DashboardData };
function Sidebar({ profile, data, hide }: { hide?: () => void } & Props) {
  const w = data.wedding;
  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto border-r border-outline bg-warm-surface p-4 wrap-anywhere">
      <div className="px-2">
        <div className="flex items-center justify-between">
          <Brand small />
          {hide && (
            <button className="focus-ring size-11" onClick={hide} aria-label="Close menu">
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="mt-3 rounded-md border border-outline bg-surface p-3 font-medium">
          {w.name}
          <p className="mt-0.5 text-body-sm text-on-surface-muted">/w/{w.slug}</p>
        </div>
      </div>
      <nav aria-label="Workspace">
        {groups.map(([title, ...items]) => (
          <div key={title} className="mb-5">
            <p className="mb-1 px-2 text-label-md text-on-surface-muted">{title}</p>
            {items.map((item) => {
              const [icon, label, path] = item;
              if (label === "Wedding Settings" && w.role !== "admin") return null;
              const style = "my-1 flex items-center gap-2 rounded-control px-3 py-2 text-label-lg ";
              return path ? (
                <Link
                  key={label}
                  href={path}
                  onClick={hide}
                  aria-current={label === "Members" ? "page" : undefined}
                  className={style + "focus-ring hover:bg-canvas aria-[current=page]:bg-sage-tint"}
                >
                  <Icon name={icon} />
                  {label}
                </Link>
              ) : (
                <span
                  key={label}
                  aria-disabled="true"
                  title="Coming soon"
                  className={style + "text-on-surface-muted"}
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
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-outline px-2 pt-3">
        <div className="flex items-center gap-2">
          <Avatar name={profile.name} />
          <div>
            {profile.name.split(" ")[0]}
            <p className="text-body-sm text-on-surface-muted capitalize">{w.role}</p>
          </div>
        </div>
        <SignOutButton plain />
      </div>
    </div>
  );
}

type Row = DashboardData["members"][number] | DashboardData["invitations"][number];
function MemberList({
  title,
  rows,
  admin,
  open,
  pending = false,
}: {
  title: string;
  rows: Row[];
  admin: boolean;
  open: (state: MemberAction) => void;
  pending?: boolean;
}) {
  const grid =
    "lg:grid lg:grid-cols-[minmax(0,2.4fr)_1fr_1.25fr_minmax(250px,1.6fr)] lg:items-center lg:gap-4";
  return (
    <section>
      <h2 className="mb-3 text-headline-sm">
        {title} ({rows.length})
      </h2>
      {!rows.length ? (
        <p className={panel + " p-5 text-on-surface-muted"}>No {title.toLowerCase()}.</p>
      ) : (
        <div className="flex flex-col gap-3 lg:gap-0 lg:overflow-hidden lg:rounded-md lg:border lg:border-outline">
          <div
            aria-hidden="true"
            className={grid + " hidden bg-warm-surface px-5 py-3 text-label-md text-on-surface-muted"}
          >
            <span>{pending ? "Invited person" : "Member"}</span>
            <span>Role</span>
            <span>Status</span>
            <span className="text-right">{admin ? "Actions" : ""}</span>
          </div>
          {rows.map((row, index) => {
            const invited = "delivery" in row;
            const name = invited ? row.email.split("@")[0] : row.name;
            const label = invited ? invitationStatus(row) : "Active";
            const danger = secondary + " flex-1 !px-3 text-error lg:flex-none";
            const neutral = secondary + " flex-1 !bg-canvas !px-3 lg:flex-none";
            return (
              <article
                key={row.id}
                className={
                  grid +
                  " flex flex-wrap items-center gap-2.5 border-outline bg-surface p-4 max-lg:rounded-md max-lg:border lg:border-t lg:px-5"
                }
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={name} index={invited ? -1 : index} />
                  <div className="min-w-0">
                    <h3 className="font-medium">
                      {name}
                      {!invited && row.self && " (You)"}
                    </h3>
                    <p className="text-body-sm text-on-surface-muted">{row.email}</p>
                    {invited && (
                      <p className="text-label-md text-on-surface-muted capitalize lg:hidden">{row.role}</p>
                    )}
                  </div>
                </div>
                <div className={invited ? "hidden lg:block" : ""}>
                  <Badge role={row.role} />
                </div>
                <div className={invited ? "" : "max-lg:sr-only"}>
                  <span
                    className={
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-md " +
                      (invited ? "bg-warning-container text-warning" : "bg-sage-tint text-primary")
                    }
                  >
                    <span className="hidden lg:inline-flex">
                      <Icon name={invited ? "schedule" : "check_circle"} size={14} />
                    </span>
                    {label === "Pending invitation" ? (
                      <>
                        Pending<span className="hidden lg:inline">invitation</span>
                      </>
                    ) : (
                      label
                    )}
                  </span>
                </div>
                {!invited && row.role === "admin" ? (
                  <p className="hidden text-right text-body-sm text-on-surface-muted lg:block">
                    Wedding creator
                  </p>
                ) : (
                  admin && (
                    <div className="flex justify-end gap-2 border-outline max-lg:w-full max-lg:border-t max-lg:pt-2">
                      {invited ? (
                        <>
                          <Button
                            variant="secondary"
                            className={neutral}
                            onClick={() => open({ action: "resend", person: row })}
                          >
                            Resend<span className="hidden lg:inline">invitation</span>
                          </Button>
                          <Button
                            variant="secondary"
                            className={danger}
                            onClick={() => open({ action: "revoke", person: row })}
                          >
                            Revoke
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="secondary"
                            className={neutral}
                            onClick={() => open({ action: "role", person: row })}
                          >
                            Change role
                          </Button>
                          <Button
                            variant="secondary"
                            className={danger}
                            onClick={() => open({ action: "remove", person: row })}
                          >
                            Remove
                          </Button>
                        </>
                      )}
                    </div>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function Members({ data, profile, invite }: Props & { invite: boolean }) {
  const admin = data.wedding.role === "admin";
  const [state, open] = useState<MemberAction | null>(invite && admin ? { action: "invite" } : null);
  const [message, setMessage] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const expired = data.invitations.filter((i) => i.expired);
  const failed = data.invitations.filter((i) => !i.expired && i.delivery === "failed");
  return (
    <div className="min-h-dvh wrap-anywhere lg:pl-sidebar">
      <aside className="fixed inset-y-0 left-0 hidden w-sidebar lg:block">
        <Sidebar data={data} profile={profile} />
      </aside>
      <dialog
        aria-label="Workspace menu"
        ref={drawer}
        className="m-0 h-dvh max-h-none w-72 bg-warm-surface text-on-surface backdrop:bg-on-surface/40"
      >
        <Sidebar data={data} profile={profile} hide={() => drawer.current?.close()} />
      </dialog>
      <header className="flex min-h-[69px] items-center justify-between gap-2 border-b border-outline bg-surface px-4 py-3 lg:px-8 lg:py-4">
        <div className="flex items-center gap-2.5 lg:hidden">
          <button
            className="focus-ring grid size-11 place-items-center rounded-control border border-outline bg-canvas"
            aria-label="Open menu"
            onClick={() => drawer.current?.showModal()}
          >
            <Icon name="menu" size={21} />
          </button>
          <Link href="/dashboard" className="focus-ring grid gap-0.5 rounded-control">
            <Logo small />
            <p className="text-label-md text-on-surface-muted">Settings · Members</p>
          </Link>
        </div>
        <div className="hidden text-label-lg lg:block">
          <span className="text-label-md text-on-surface-muted">Settings</span>{" "}
          <span className="mx-2">/</span> Members
        </div>
        {admin && (
          <Button className="max-lg:!px-3" onClick={() => open({ action: "invite" })}>
            <Icon name="person_add" />
            Invite<span className="hidden lg:inline">member</span>
          </Button>
        )}
      </header>
      <main className="grid max-w-[1040px] gap-6 px-4 py-6 lg:p-8">
        <div>
          <h1 className="font-display text-display-md-mobile lg:text-headline-lg">Family &amp; members</h1>
          <p className="mt-1.5 text-on-surface-muted">
            {admin
              ? "Manage the people helping you plan your wedding."
              : "Meet the people planning this wedding."}
          </p>
        </div>
        {message && (
          <p className="rounded-control bg-sage-tint p-3 text-primary" role="status">
            {message}
          </p>
        )}
        <MemberList title="Active members" rows={data.members} admin={admin} open={open} />
        {admin && (
          <MemberList
            title="Pending invitations"
            rows={data.invitations.filter((i) => !i.expired && i.delivery !== "failed")}
            admin
            open={open}
            pending
          />
        )}
        {admin && failed.length > 0 && (
          <MemberList title="Failed deliveries" rows={failed} admin open={open} pending />
        )}
        {admin && expired.length > 0 && (
          <MemberList title="Expired invitations" rows={expired} admin open={open} pending />
        )}
      </main>
      {state && admin && (
        <MemberDialog
          state={state}
          testEmailOnly={data.testEmailOnly}
          wedding={data.wedding}
          close={(value) => {
            open(null);
            setMessage(value ?? "");
            if (invite) window.history.replaceState(null, "", "/settings/members");
          }}
        />
      )}
    </div>
  );
}
