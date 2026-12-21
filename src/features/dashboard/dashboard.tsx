"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { daysUntil, formatDate, weddingClock, type Details, type Profile, type Role } from "@/lib/wedding";
import type { DashboardData } from "@/server/modules/dashboard/service";
import { Account } from "@/features/weddings/account";
import { Avatar, Badge, Brand, heading, Icon, panel, secondary } from "@/features/weddings/shared";
import { Dialog } from "@/features/weddings/dialog";
import { DetailsForm } from "@/features/weddings/details";
import { useRequest } from "@/features/weddings/client";
import { EventIcon, styleFor } from "@/features/events/celebrations";
import { EventEditor } from "@/features/events/editor";
import { invitationStatus, MemberDialog, type MemberAction } from "@/features/members/actions";
import portrait from "@/features/marketing/assets/nikhil-priya.webp";

type Props = { profile: Profile; data: DashboardData };
type Event = DashboardData["events"][number];

function Navigation({ profile, role }: { profile: Profile; role: Role }) {
  return (
    <header className="sticky top-0 z-30 border-b border-outline bg-surface">
      <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-4 py-3 md:px-6 md:py-3.5">
        <div className="flex items-center gap-8">
          <Brand />
          <nav
            className="hidden items-center gap-1 text-label-lg text-on-surface-muted lg:flex"
            aria-label="Workspace"
          >
            <Link
              className="focus-ring rounded-control bg-sage-tint px-3.5 py-2 text-on-surface"
              href="/dashboard"
            >
              Overview
            </Link>
            <Link className="focus-ring px-3.5 py-2 hover:text-primary" href="/dashboard#celebrations">
              Celebrations
            </Link>
            {["Guests & RSVP", "Budget"].map((label) => (
              <span key={label} aria-disabled="true" title="Coming soon" className="px-3.5 py-2">
                {label}
                <span className="sr-only"> coming soon</span>
              </span>
            ))}
            <Link className="focus-ring px-3.5 py-2 hover:text-primary" href="/settings/members">
              Family &amp; Members
            </Link>
          </nav>
        </div>
        <Account profile={profile} role={role} />
      </div>
    </header>
  );
}

function WeddingEditor({ wedding, close }: { wedding: DashboardData["wedding"]; close: () => void }) {
  const { name, bride, groom, date, city } = wedding;
  const [value, setValue] = useState<Details>({ name, bride, groom, date, city });
  const { run, pending, error } = useRequest();
  return (
    <Dialog title="Edit wedding details" close={close} pending={pending}>
      <DetailsForm
        editing
        value={value}
        onChange={setValue}
        onBack={close}
        pending={pending}
        error={error}
        onNext={async (details) => {
          if (await run("weddings/" + wedding.id, details, "PATCH")) close();
        }}
      />
    </Dialog>
  );
}

function Summary({
  data,
  asOf,
  invite,
  edit,
}: {
  data: DashboardData;
  asOf: string;
  invite: () => void;
  edit: () => void;
}) {
  const { wedding: w, events } = data;
  const days = daysUntil(w.date, asOf);
  const count = days === null ? "Undecided" : days < 0 ? "Past" : days === 0 ? "Today" : String(days);
  const label =
    days === null
      ? "Wedding date"
      : days < 0
        ? "Wedding date"
        : days === 0
          ? "Wedding day"
          : (days === 1 ? "day" : "days") + " until the wedding";
  const photo = (
    <Image
      src={portrait}
      alt=""
      className="size-14 shrink-0 rounded-full border border-outline object-cover md:size-16"
    />
  );
  const showCouple = ![w.groom, w.bride].every((name) => w.name.toLowerCase().includes(name.toLowerCase()));
  return (
    <section className={panel + " grid items-center gap-6 p-5 md:grid-cols-[2fr_1fr] md:p-8"}>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-full border border-outline bg-warm-surface px-3 py-1 text-label-md">
            <span className="hidden size-2 rounded-full bg-primary md:inline" />
            <span className="max-md:sr-only">Private wedding workspace · /w/{w.slug}</span>
            <span aria-hidden="true" className="shrink-0 md:hidden">
              {days === null
                ? "Date undecided"
                : days && days > 0
                  ? days + " day" + (days === 1 ? "" : "s") + " to go"
                  : count}
            </span>
          </div>
          <span className="text-right text-body-sm text-primary md:hidden">/w/{w.slug}</span>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="md:hidden">{photo}</div>
          <div className="min-w-0">
            <h1 className={heading}>{w.name}</h1>
            {showCouple && (
              <p className="text-on-surface-muted">
                {w.groom} &amp; {w.bride}
              </p>
            )}
            <p className="mt-1 text-body-sm text-on-surface-muted md:hidden">
              {formatDate(w.date)} · {w.city || "City undecided"}
            </p>
          </div>
        </div>
        <div className="hidden flex-wrap items-center gap-x-6 gap-y-2 text-primary md:flex">
          <span className="inline-flex items-center gap-2">
            <Icon name="calendar_today" />
            <strong className="font-medium text-on-surface">{formatDate(w.date, true)}</strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <Icon name="location_on" />
            <strong className="font-medium text-on-surface">{w.city || "City undecided"}</strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <Icon name="event" />
            <span className="text-on-surface-muted">
              {events.length} celebration{events.length === 1 ? "" : "s"} planned
            </span>
          </span>
        </div>
        {w.role === "admin" && (
          <div className="flex flex-wrap gap-3 md:pt-2">
            <Button className="max-md:w-full" onClick={invite}>
              <Icon name="person_add" />
              Invite family member
            </Button>
            <Button variant="secondary" className={secondary + " max-md:hidden"} onClick={edit}>
              Edit wedding details
            </Button>
          </div>
        )}
      </div>
      <div className="hidden flex-col items-center gap-3 rounded-md border border-outline bg-warm-surface p-6 text-center md:flex">
        {photo}
        <div className="grid gap-0.5">
          <span className="font-display text-display-md tabular-nums">{count}</span>
          <span className="text-label-lg">{label}</span>
          <span className="text-body-sm text-on-surface-muted">As of {formatDate(asOf)}</span>
        </div>
      </div>
    </section>
  );
}

function Card({ event }: { event: Event }) {
  const { tint, description } = styleFor(event.name);
  return (
    <Link
      href={"/events/" + event.id}
      className="focus-ring flex min-w-0 items-center gap-3 rounded-md border border-outline bg-surface p-4 hover:border-primary md:flex-col md:items-stretch md:justify-between md:gap-4 md:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <EventIcon name={event.name} />
        <span className={tint + " hidden rounded-full px-2.5 py-0.5 text-label-md md:inline"}>
          {formatDate(event.date)}
        </span>
      </div>
      <div className="min-w-0 flex-1 md:flex-none">
        <h3 className="text-title-md">{event.name}</h3>
        <p className="text-body-sm text-on-surface-muted md:mt-1">
          <span className="hidden md:inline">{description}</span>
          <span className="md:hidden">{formatDate(event.date)}</span>
          {event.time && " · " + event.time}
          {event.venue && " · " + event.venue}
        </p>
      </div>
      <div className="hidden items-center justify-between border-t border-outline pt-3 text-body-sm text-on-surface-muted md:flex">
        Guest count unavailable{" "}
        <span className="inline-flex items-center gap-1 text-label-md text-primary">
          Open <Icon name="arrow_forward" size={16} />
        </span>
      </div>
      <span className="text-on-surface-muted md:hidden">
        <Icon name="chevron_right" />
      </span>
    </Link>
  );
}

function Family({ data, open }: { data: DashboardData; open: (action: MemberAction) => void }) {
  const { members, wedding } = data;
  const invitations = data.invitations.filter((i) => !i.expired);
  const failed = invitations.filter((i) => i.delivery === "failed").length;
  const pending = invitations.length - failed;
  const admin = wedding.role === "admin";
  const rows = [
    ...members.map((m) => ({ ...m, name: m.name + (m.self ? " (You)" : ""), pending: false as const })),
    ...invitations.map((i) => ({ ...i, name: i.email, pending: true as const })),
  ];
  return (
    <section className={panel + " flex flex-col p-5 md:gap-5 md:p-6"}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 md:border-b md:border-outline md:pb-4">
        <div>
          <h2 className="font-display text-headline-lg">Family &amp; members</h2>
          <p className="mt-0.5 hidden text-body-sm text-on-surface-muted md:block">
            {members.length} active planner{members.length === 1 ? "" : "s"}
            {admin && " and " + pending + " pending invitation" + (pending === 1 ? "" : "s")}
            {failed > 0 && " · " + failed + " failed " + (failed === 1 ? "delivery" : "deliveries")}
            . {admin && rows.length === 1 && "Invite family to plan together."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/settings/members" className="focus-ring text-label-lg text-primary md:hidden">
            {admin ? "Manage" : "View"}
          </Link>
          <ButtonLink
            href="/settings/members"
            variant="secondary"
            className={secondary + " !bg-canvas max-md:hidden"}
          >
            {admin ? "Manage members" : "View members"}
          </ButtonLink>
          {admin && (
            <Button className="max-md:hidden" onClick={() => open({ action: "invite" })}>
              <Icon name="person_add" />
              Invite member
            </Button>
          )}
        </div>
      </div>
      <div className="grid md:grid-cols-2 md:gap-4 lg:grid-cols-4">
        {rows.map((row, i) => (
          <div
            className="flex min-w-0 items-center justify-between gap-3 border-outline max-md:py-2.5 max-md:not-last:border-b md:justify-start md:rounded-md md:border md:bg-canvas md:p-4"
            key={row.id}
          >
            <div className="hidden md:block">
              <Avatar name={row.name} index={row.pending ? -1 : i} />
            </div>
            <div className="min-w-0">
              <p className="md:truncate md:font-medium">{row.name}</p>
              <p
                className={
                  "hidden text-label-md capitalize md:block " +
                  (row.pending ? "text-warning" : "text-primary")
                }
              >
                {row.pending ? invitationStatus(row) : row.role + " · Active"}
              </p>
            </div>
            {row.pending && row.delivery === "failed" && (
              <button
                className="focus-ring min-h-control shrink-0 text-label-md text-primary underline"
                onClick={() => open({ action: "resend", person: row })}
              >
                Retry
              </button>
            )}
            <span className="max-w-[45%] shrink-0 md:hidden">
              {row.pending ? (
                <span className="inline-block rounded-md bg-warning-container px-2 py-0.5 text-center text-label-md text-warning">
                  {row.delivery === "queued" ? "Pending" : invitationStatus(row)}
                </span>
              ) : (
                <Badge role={row.role} />
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function EventDetails({
  profile,
  role,
  event,
  weddingId,
}: {
  profile: Profile;
  role: Role;
  event: Event;
  weddingId: string;
}) {
  const [editing, setEditing] = useState(false);
  const admin = role === "admin";
  return (
    <div className="wrap-anywhere">
      <Navigation profile={profile} role={role} />
      <main className="mx-auto max-w-content px-4 py-6 md:px-6 md:py-8">
        <section className={panel + " mx-auto grid w-full max-w-xl gap-5 p-6 md:p-8"}>
          <Link className="focus-ring text-primary" href="/dashboard#celebrations">
            ← Planned celebrations
          </Link>
          <EventIcon name={event.name} />
          <h1 className={heading}>{event.name}</h1>
          <p>
            {formatDate(event.date, true)} · {event.time || "Time undecided"} ·{" "}
            {event.venue || "Venue undecided"}
          </p>
          <p className="text-on-surface-muted">Guest counts and budgets are not available yet.</p>
          {admin && <Button onClick={() => setEditing(true)}>Edit celebration</Button>}
        </section>
      </main>
      {admin && editing && (
        <EventEditor weddingId={weddingId} event={event} close={() => setEditing(false)} />
      )}
    </div>
  );
}

export function Dashboard({ profile, data }: Props) {
  const edit = useSearchParams().get("edit") === "1";
  const router = useRouter();
  const { wedding, events } = data;
  const admin = wedding.role === "admin";
  const [modal, setModal] = useState<"" | "edit" | "event">("");
  const [message, setMessage] = useState("");
  const [memberAction, setMemberAction] = useState<MemberAction | null>(null);
  const [{ date: asOf, time }, setClock] = useState({ date: data.asOf, time: data.asOfTime });
  useEffect(() => {
    const tick = () => setClock(weddingClock());
    const timer = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  const invite = () => setMemberAction({ action: "invite" });
  function close(message = "") {
    setModal("");
    setMemberAction(null);
    setMessage(message);
    if (edit) window.history.replaceState(null, "", location.pathname);
    router.refresh();
  }
  const upcoming = events
    .filter((e) => e.date && (e.date > asOf || (e.date === asOf && (!e.time || e.time >= time))))
    // Show untimed celebrations after scheduled ones on the same day.
    .sort((a, b) => (a.date + (a.time ?? "24:00")).localeCompare(b.date + (b.time ?? "24:00")))[0];
  return (
    <div className="wrap-anywhere">
      <Navigation profile={profile} role={wedding.role} />
      <main className="mx-auto flex max-w-content flex-col gap-6 px-4 py-6 md:gap-8 md:px-6 md:py-8">
        {message && (
          <p role="status" className="rounded-control bg-sage-tint p-3">
            {message}
          </p>
        )}
        <Summary data={data} asOf={asOf} edit={() => setModal("edit")} invite={invite} />
        <section id="celebrations" className="scroll-mt-24">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4">
            <div>
              <h2 className="font-display text-headline-lg">Planned celebrations</h2>
              <p className="mt-0.5 hidden text-body-sm text-on-surface-muted md:block">
                Open a celebration to {admin ? "set" : "view"} its date, time and venue.
              </p>
            </div>
            <span className="text-label-md text-on-surface-muted md:hidden">
              {events.length} event{events.length === 1 ? "" : "s"}
            </span>
            {admin && (
              <Button
                variant="secondary"
                className={secondary + " max-md:hidden"}
                onClick={() => setModal("event")}
              >
                <Icon name="add" />
                Add celebration
              </Button>
            )}
          </div>
          {upcoming && (
            <p className="mb-3 text-body-sm text-primary">
              Up next · {upcoming.name} · {formatDate(upcoming.date)}
            </p>
          )}
          <div className="grid gap-2.5 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
            {events.map((e) => (
              <Card key={e.id} event={e} />
            ))}
          </div>
          {!events.length && <p>No celebrations planned yet.</p>}
          {admin && (
            <Button
              variant="secondary"
              className={secondary + " mt-3 w-full md:hidden"}
              onClick={() => setModal("event")}
            >
              <Icon name="add" />
              Add celebration
            </Button>
          )}
        </section>
        <Family data={data} open={setMemberAction} />
      </main>
      {admin && memberAction && (
        <MemberDialog wedding={wedding} testEmailOnly={data.testEmailOnly} state={memberAction} close={close} />
      )}
      {admin && (edit || modal === "edit") && <WeddingEditor wedding={wedding} close={() => close()} />}
      {admin && modal === "event" && (
        <EventEditor weddingId={wedding.id} close={() => close()} />
      )}
    </div>
  );
}
