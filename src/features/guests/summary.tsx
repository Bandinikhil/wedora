"use client";
import Link from "next/link";
import { useWeddingClock, Workspace } from "@/features/workspace/workspace";
import { EventIcon } from "@/features/events/celebrations";
import { heading, Icon, panel } from "@/features/weddings/shared";
import { canManageGuests, replies } from "@/lib/guests";
import { isCompleted, formatDate, type Profile, type weddingClock } from "@/lib/wedding";
import type { DashboardData } from "@/server/modules/dashboard/service";

export type Shell = {
  profile: Profile;
  wedding: DashboardData["wedding"];
  initial: ReturnType<typeof weddingClock>;
};

export function GuestHeading({
  count,
  summary = false,
  manage,
}: {
  count: number;
  summary?: boolean;
  manage?: boolean;
}) {
  return (
    <div>
      <h1 className={heading}>Guests &amp; RSVP</h1>
      <p className="mt-1 text-on-surface-muted">
        {summary
          ? "Track replies from each household and plan for the number of people attending."
          : manage
            ? "Choose celebrations for each guest, then share their personal invitation link."
            : "View the guest list and replies for each celebration."}
      </p>
      <nav
        aria-label="Guests and replies"
        className="mt-4 flex gap-6 border-b border-outline max-[370px]:gap-3 sm:gap-8"
      >
        {["Guest list", "RSVP summary"].map((label, i) => (
          <Link
            key={label}
            href={i ? "/rsvp" : "/guests"}
            aria-label={label}
            aria-current={Boolean(i) === summary ? "page" : undefined}
            className="focus-ring -mb-px flex min-h-12 max-[370px]:gap-1 max-[370px]:text-[13px] items-center justify-center gap-2 border-b-[3px] border-transparent text-label-lg text-on-surface-muted hover:text-primary aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary-hover"
          >
            <Icon name={i ? "mail" : "group"} />
            {label}
            {!i && (
              <span className="rounded-full bg-sage-tint px-2 py-0.5 text-label-md text-primary-hover">
                {count}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}

const statuses = ["accepted", "pending", "declined"] as const;
export const tones = {
  accepted: "bg-[#46755d]",
  pending: "bg-[#c58a34]",
  declined: "bg-[#ad6467]",
};

type Totals = Record<keyof typeof replies, number>;
function total(t: Totals) {
  return t.accepted + t.pending + t.declined;
}
function Breakdown({ counts }: { counts: Totals }) {
  return (
    <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-[#eeece4]">
      {statuses.map((s) => (
        <div key={s} className={tones[s]} style={{ width: (counts[s] / (total(counts) || 1)) * 100 + "%" }} />
      ))}
    </div>
  );
}

export function Summary({
  profile,
  wedding,
  summary,
  initial,
}: Shell & { summary: DashboardData["guests"] }) {
  const now = useWeddingClock(initial);
  const counts = summary.events.reduce(
    (acc, row) => ({
      accepted: acc.accepted + row.accepted,
      declined: acc.declined + row.declined,
      pending: acc.pending + row.pending,
    }),
    { accepted: 0, declined: 0, pending: 0 },
  );
  const received = counts.accepted + counts.declined;
  const rate = Math.round((100 * received) / (total(counts) || 1));
  return (
    <Workspace profile={profile} wedding={wedding} page="Guests & RSVP" today={now.date}>
      <GuestHeading summary count={summary.parties} />
      <section className={panel + " grid items-center gap-5 p-5 shadow-card sm:grid-cols-[1fr_1.3fr] sm:p-6"}>
        <div className="flex items-center gap-4">
          <div
            className="grid size-20 shrink-0 place-items-center rounded-full p-2"
            style={{ background: "conic-gradient(#456b58 " + rate + "%, #e6ede6 0)" }}
          >
            <div className="grid size-full place-items-center rounded-full bg-white text-lg font-semibold tabular-nums">
              {rate}%
            </div>
          </div>
          <div>
            <h2 className="font-display text-[26px] leading-tight">RSVP progress</h2>
            <p className="mt-1 text-body-sm text-on-surface-muted">
              {received} of {total(counts)} event replies received
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-outline max-sm:border-t max-sm:border-outline max-sm:pt-4">
          {statuses.map((s) => (
            <div key={s} className="flex flex-col-reverse gap-1 text-center">
              <dt className="flex items-center justify-center gap-1.5 text-xs text-on-surface-muted sm:text-[13px]">
                <span className={"size-2 rounded-full " + tones[s]} />
                {replies[s]}
              </dt>
              <dd className="text-2xl font-medium tabular-nums">{counts[s]}</dd>
            </div>
          ))}
        </dl>
      </section>
      {!!summary.invited && (
        <section className={panel + " flex flex-wrap items-center justify-between gap-3 p-5"}>
          <div>
            <h2 className="text-title-md">Household replies</h2>
            <p className="mt-1 text-body-md text-on-surface-muted">
              {summary.complete} complete · {summary.partial} partial ·{" "}
              {summary.invited - summary.complete - summary.partial} no reply
            </p>
          </div>
          {canManageGuests(wedding.role) && summary.events.some((e) => e.pending && !isCompleted(e, now)) && (
            <Link
              href="/guests?whatsapp=pending"
              className="focus-ring inline-flex min-h-control items-center gap-2 rounded-control bg-primary px-4 text-label-lg text-white"
            >
              Remind pending guests <Icon name="arrow_forward" />
            </Link>
          )}
        </section>
      )}
      <div>
        <h2 className="mb-4 font-display text-headline-lg">Replies by celebration</h2>
        {!summary.events.length && (
          <p className={panel + " p-6"}>
            No active celebrations.{" "}
            <Link className="focus-ring text-primary underline" href="/events">
              View celebrations
            </Link>
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {summary.events.map((event) => {
            const href = "/guests?event=" + event.eventId;
            const n = total(event);
            return (
              <section
                key={event.eventId}
                className={panel + " flex min-w-0 flex-col gap-4 p-4 shadow-card sm:p-5"}
              >
                <Link href={href} className="focus-ring group flex items-center gap-3">
                  <EventIcon name={event.name} />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold group-hover:text-primary">{event.name}</h3>
                    <p className="mt-0.5 text-body-sm text-on-surface-muted">
                      {event.date && formatDate(event.date) + " · "}
                      {n} {n === 1 ? "invitation" : "invitations"}
                    </p>
                  </div>
                  <span className="text-right text-xs text-primary-hover">
                    <strong className="block text-2xl font-semibold tabular-nums">{event.attending}</strong>
                    attending
                  </span>
                  <Icon name="chevron_right" />
                </Link>
                <div className="mt-auto">
                  <Breakdown counts={event} />
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {statuses.map((status) => (
                    <Link
                      key={status}
                      href={href + "&status=" + status}
                      aria-label={event.name + " · " + event[status] + " " + replies[status]}
                      className="focus-ring flex flex-col items-center justify-center gap-1 rounded-control py-1 text-xs hover:bg-warm-surface sm:text-body-sm xl:flex-row xl:gap-2"
                    >
                      <span className="flex items-center gap-1.5 text-on-surface-muted">
                        <span className={"size-2 rounded-full " + tones[status]} />
                        {replies[status]}
                      </span>
                      <strong className="text-sm font-semibold tabular-nums">{event[status]}</strong>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </Workspace>
  );
}
