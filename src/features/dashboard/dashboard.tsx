"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  daysUntil,
  formatDate,
  bySchedule,
  canManageCelebrations,
  isCompleted,
  type Details,
  type Profile,
  type ScheduleItem,
} from "@/lib/wedding";
import { money } from "@/lib/planning";
import { reminderDue } from "@/lib/whatsapp";
import { canManageGuests } from "@/lib/guests";
import type { DashboardData } from "@/server/modules/dashboard/service";
import { Workspace, useWeddingClock } from "@/features/workspace/workspace";
import { Avatar, heading, Icon, panel, secondary } from "@/features/weddings/shared";
import { Dialog } from "@/features/weddings/dialog";
import { DetailsForm } from "@/features/weddings/details";
import { useRequest } from "@/features/weddings/client";
import { EventIcon, timeLabel } from "@/features/events/celebrations";
import { EventEditor } from "@/features/events/editor";
import { MemberDialog, type MemberAction } from "@/features/members/actions";
import portrait from "@/features/marketing/assets/wedding-couple.webp";

type Props = { profile: Profile; data: DashboardData };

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

const title = "font-display text-headline-lg";
const card = panel + " p-4 sm:p-6";
function Family({ data, open }: { data: DashboardData; open: (action: MemberAction) => void }) {
  const { members, invitations, wedding } = data;
  const active = invitations.filter((i) => !i.expired);
  const failed = active.filter((i) => i.delivery === "failed");
  const pending = active.length - failed.length;
  const admin = wedding.role === "admin";
  return (
    <section className={card + " flex flex-wrap items-center justify-between gap-4"}>
      <div>
        <h2 className={title}>Family &amp; members</h2>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <div className="flex -space-x-2">
            {members.slice(0, 6).map((m, i) => (
              <span key={m.id} title={m.name} className="rounded-full ring-2 ring-white">
                <Avatar name={m.name} index={i} />
              </span>
            ))}
          </div>
          <p className="text-body-sm text-on-surface-muted">
            {members.length} active family member{members.length !== 1 && "s"}
            {admin && " · " + pending + " pending invitation" + (pending === 1 ? "" : "s")}
            {!!failed.length &&
              " · " + failed.length + " failed " + (failed.length === 1 ? "delivery" : "deliveries")}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 max-sm:grid max-sm:w-full">
        <ButtonLink href="/settings/members" variant="secondary" className={secondary}>
          {admin ? "Manage members" : "View members"}
        </ButtonLink>
        {admin && (
          <Button onClick={() => open({ action: "invite" })}>
            <Icon name="person_add" />
            Invite family member
          </Button>
        )}
      </div>
      {admin &&
        failed.map((i) => (
          <div key={i.id} className="flex w-full flex-wrap items-center gap-3 border-t border-outline pt-3">
            <span>{i.email}</span>
            <span className="text-error">Delivery failed</span>
            <Button variant="ghost" onClick={() => open({ action: "resend", person: i })}>
              Retry
            </Button>
          </div>
        ))}
    </section>
  );
}
function Highlights({
  events,
  now,
  canManage,
}: {
  events: ScheduleItem[];
  now: { date: string; time: string };
  canManage: boolean;
}) {
  const upcoming = events.find((e) => e.date && !isCompleted(e, now));
  const remaining = daysUntil(upcoming?.date ?? null, now.date);
  const incomplete = events.filter((e) => !isCompleted(e, now) && (!e.date || !e.time || !e.venue));
  return (
    <div className="grid gap-5 md:grid-cols-[7fr_5fr] lg:gap-6">
      <section className={card + " flex flex-col gap-4"}>
        {upcoming ? (
          <>
            <div>
              <p className="text-label-lg text-primary">
                Up next<span className="sr-only"> · {upcoming.name}</span>
              </p>
              <div className="mt-4 flex items-start gap-4">
                <EventIcon name={upcoming.name} />
                <div>
                  <p className={title}>{upcoming.name}</p>
                  <p className="mt-1">
                    {formatDate(upcoming.date, true)} · {timeLabel(upcoming.time)}
                  </p>
                  <p className="mt-1 text-body-sm text-on-surface-muted">
                    {upcoming.venue || "Venue undecided"}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-4">
              <span className="text-body-sm text-on-surface-muted">
                {remaining === 0 ? "Today" : remaining === 1 ? "Tomorrow" : remaining + " days away"}
              </span>
              <ButtonLink href={"/events/" + upcoming.id} className="max-sm:!px-3">
                Open celebration
                <Icon name="arrow_forward" />
              </ButtonLink>
            </div>
          </>
        ) : (
          <>
            <h2 className={title}>Up next</h2>
            <p>No upcoming celebrations scheduled.</p>
            <Link href="/events" className="focus-ring text-primary">
              View celebrations →
            </Link>
          </>
        )}
      </section>
      <section className={card}>
        <h2 className={title}>Needs your attention</h2>
        {incomplete.length ? (
          <div className="mt-3 divide-y divide-outline">
            {incomplete.slice(0, 3).map((e) => {
              const field = !e.date ? "date" : !e.venue ? "venue" : "time";
              return (
                <Link
                  key={e.id}
                  href={"/events/" + e.id + (canManage ? "?edit=" + field : "")}
                  className="focus-ring flex min-h-control items-center gap-3 py-2.5 hover:text-primary"
                >
                  <span className="rounded-full bg-champagne p-2">
                    <Icon name={field === "venue" ? "location_on" : "calendar_today"} />
                  </span>
                  <span className="flex-1">
                    {canManage
                      ? (field === "date"
                          ? "Choose a date for "
                          : field === "venue"
                            ? "Add a venue for "
                            : "Set a time for ") + e.name
                      : e.name + " · " + field + " pending"}
                  </span>
                  <Icon name="chevron_right" />
                </Link>
              );
            })}
            {incomplete.length > 3 && (
              <Link className="focus-ring block pt-3 text-label-lg text-primary" href="/events">
                Review the full schedule →
              </Link>
            )}
          </div>
        ) : (
          <p className="mt-3 text-on-surface-muted">No missing dates, times or venues to review.</p>
        )}
      </section>
    </div>
  );
}
export function Dashboard({ profile, data }: Props) {
  const edit = useSearchParams().get("edit") === "1";
  const router = useRouter();
  const w = data.wedding;
  const events = [...data.events].sort(bySchedule);
  const { tasks, shopping, finance, vendors } = data.planning;
  const attendance = new Map(data.guests.events.map((row) => [row.eventId, row]));
  const admin = w.role === "admin";
  const canManage = canManageCelebrations(w.role);
  const [modal, setModal] = useState<"" | "edit" | "event">("");
  const [message, setMessage] = useState("");
  const [memberAction, setMemberAction] = useState<MemberAction | null>(null);
  const now = useWeddingClock({ date: data.asOf, time: data.asOfTime });
  const days = daysUntil(w.date, now.date);
  function close(value = "") {
    setMemberAction(null);
    setModal("");
    setMessage(value);
    if (edit) window.history.replaceState(null, "", "/dashboard");
    router.refresh();
  }
  const add = (
    <Button className="max-sm:!px-3" onClick={() => setModal("event")}>
      <Icon name="add" />
      Add celebration
    </Button>
  );
  return (
    <Workspace
      profile={profile}
      wedding={w}
      today={now.date}
      page="Overview"
      actions={canManage && <div className="hidden lg:block">{add}</div>}
    >
      {message && (
        <p className="rounded-md bg-sage-tint p-3" role="status">
          {message}
        </p>
      )}
      <div>
        <p className={heading}>Welcome back, {profile.name.split(/\s+/)[0]}</p>
        <p className="mt-1 hidden text-on-surface-muted sm:block">
          Here’s where things stand for your wedding celebrations{w.city ? " in " + w.city : ""}.
        </p>
      </div>
      <section
        className={card + " grid grid-cols-[auto_1fr] items-center gap-4 sm:grid-cols-[24%_1fr_20%] sm:gap-6"}
      >
        <Image
          src={portrait}
          alt=""
          className="size-16 rounded-md border border-outline object-cover sm:aspect-[4/3] sm:size-auto sm:w-full"
        />
        <div className="min-w-0">
          <h1 className={title}>{w.name}</h1>
          {![w.groom, w.bride].every((n) => w.name.toLowerCase().includes(n.toLowerCase())) && (
            <p>
              {w.groom} &amp; {w.bride}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-body-sm">
            <span className="inline-flex items-center gap-1">
              <Icon name="calendar_today" />
              {formatDate(w.date, true)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="location_on" />
              <span>{w.city || "City undecided"}</span>
            </span>
          </div>
          {admin && (
            <button
              className="focus-ring mt-1 inline-flex min-h-control cursor-pointer items-center gap-2 text-label-lg text-primary"
              onClick={() => setModal("edit")}
            >
              Edit wedding details <Icon name="arrow_forward" size={16} />
            </button>
          )}
        </div>
        <div className="flex items-center justify-center gap-2 rounded-md border border-outline bg-warm-surface p-3 text-center max-sm:col-span-2 sm:flex-col sm:p-5">
          <span className={heading}>
            {days === null ? "Undecided" : days === 0 ? "Today" : days < 0 ? "Past" : days}
          </span>
          <span className="text-label-md text-on-surface-muted">
            {days === null || days <= 0
              ? "Wedding date"
              : days === 1
                ? "day until wedding"
                : "days until wedding"}
          </span>
        </div>
        {canManage && <div className="col-span-full grid lg:hidden">{add}</div>}
      </section>
      <section aria-label="Planning progress" className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        {[
          [
            "/tasks",
            "Tasks",
            "checklist",
            tasks.open + " open",
            tasks.overdue ? tasks.overdue + " overdue" : tasks.next || "View checklist",
            "bg-sage-tint",
          ],
          [
            "/shopping",
            "Shopping",
            "shopping_bag",
            shopping.bought + " of " + shopping.total + " bought",
            money(shopping.actual) + " spent",
            "bg-rose-tint",
          ],
          [
            "/expenses",
            "Budget & Expenses",
            "account_balance_wallet",
            money(finance.paid) + " paid",
            finance.remaining === null ? "Budget unset" : money(finance.remaining) + " remaining",
            "bg-champagne",
          ],
          [
            "/vendors",
            "Vendors",
            "storefront",
            vendors.booked + " booked",
            vendors.total + " vendors",
            "bg-lavender-mist",
          ],
        ].map(([href, label, icon, value, note, tint]) => (
          <Link
            key={href}
            href={href}
            className={"focus-ring min-w-0 rounded-lg p-4 hover:ring-1 hover:ring-primary " + tint}
          >
            <span className="flex items-center gap-2 text-label-lg">
              <Icon name={icon} />
              {label}
            </span>
            <span className="mt-3 block text-title-md">{value}</span>
            <span className="mt-1 block truncate text-body-sm text-on-surface-muted">{note}</span>
          </Link>
        ))}
      </section>
      <Highlights events={events} now={now} canManage={canManage} />
      <section className={card + " flex flex-wrap items-center justify-between gap-4"}>
        <div>
          <h2 className={title}>Guests &amp; RSVP</h2>
          <p className="mt-1 text-on-surface-muted">
            {data.guests.parties} {data.guests.parties === 1 ? "party" : "parties"} on the guest list
          </p>
          {!!data.guests.invited && (
            <p className="mt-1 text-body-sm text-on-surface-muted">
              {data.guests.complete} of {data.guests.invited} households fully replied · {data.guests.partial}{" "}
              partial
            </p>
          )}
          {canManageGuests(w.role) && !!data.guests.invited && reminderDue(w.date, now.date) && (
            <Link
              href="/guests?whatsapp=wedding"
              className="focus-ring mt-2 inline-flex min-h-control items-center gap-2 rounded-control bg-sage-tint px-3 text-label-lg text-primary-hover"
            >
              Send wedding reminders <Icon name="arrow_forward" />
            </Link>
          )}
        </div>
        <Link
          className="focus-ring inline-flex min-h-control items-center gap-2 text-label-lg text-primary"
          href="/guests"
        >
          Open guest list <Icon name="arrow_forward" />
        </Link>
      </section>
      <section id="celebrations" className="scroll-mt-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={title}>Planned celebrations</h2>
            <p className="text-body-sm text-on-surface-muted">
              {events.length} celebration{events.length !== 1 && "s"} in your wedding schedule
            </p>
          </div>
          <Link
            href="/events"
            className="focus-ring inline-flex min-h-control items-center gap-2 text-label-lg text-primary"
          >
            View all celebrations <Icon name="arrow_forward" />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => {
            const counts = attendance.get(e.id);
            return (
              <Link
                key={e.id}
                href={"/events/" + e.id}
                className={
                  panel +
                  " focus-ring flex min-w-0 items-center gap-3 p-4 hover:border-primary sm:flex-col sm:items-stretch"
                }
              >
                <div className="flex items-center justify-between">
                  <EventIcon name={e.name} />
                  <span className="hidden rounded-full bg-warm-surface px-3 py-1 text-label-md sm:block">
                    {formatDate(e.date)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-title-md">{e.name}</h3>
                  <p className="mt-1 text-body-sm text-on-surface-muted">
                    <span className="sm:hidden">{formatDate(e.date)} · </span>
                    {timeLabel(e.time)} · {e.venue || "Venue undecided"}
                  </p>
                  {data.guests.parties > 0 && counts && (
                    <p className="mt-2 text-label-md text-primary">
                      {counts.attending} attending · {counts.pending} pending
                    </p>
                  )}
                </div>
                <span className="sm:hidden">
                  <Icon name="chevron_right" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
      <Family data={data} open={setMemberAction} />
      {admin && memberAction && (
        <MemberDialog wedding={w} testEmailOnly={data.testEmailOnly} state={memberAction} close={close} />
      )}
      {admin && (edit || modal === "edit") && <WeddingEditor wedding={w} close={() => close()} />}
      {canManage && modal === "event" && <EventEditor weddingId={w.id} close={() => setModal("")} />}
    </Workspace>
  );
}
