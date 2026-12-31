"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  canManageCelebrations,
  formatDate,
  isCompleted,
  type Celebration,
  type EventValues,
  type Profile,
  type weddingClock,
} from "@/lib/wedding";
import type { DashboardData } from "@/server/modules/dashboard/service";
import { heading, Icon, panel, secondary } from "@/features/weddings/shared";
import { Workspace, useWeddingClock } from "@/features/workspace/workspace";
import { EventIcon, timeRange, weekday } from "./celebrations";
import { EventEditor } from "./editor";
import { EventMenu, StatusDialog } from "./actions";

type Props = {
  profile: Profile;
  wedding: DashboardData["wedding"];
  event: Celebration;
  adjacent: { previous?: string; next?: string };
  initial: ReturnType<typeof weddingClock>;
};
const sections = [
  [
    "description",
    "About this celebration",
    "Add description",
    "Share what makes this celebration special for your family.",
  ],
  ["dressCode", "Dress code", "Add dress code", "Add colours or attire for this occasion."],
  ["notes", "Additional notes", "Add notes", "Keep reminders for the family here."],
] as const;
type Field = keyof EventValues;
export function EventDetails({ profile, wedding, event: e, adjacent, initial }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const canManage = canManageCelebrations(wedding.role);
  const now = useWeddingClock(initial);
  const field = params.get("edit");
  const [editing, edit] = useState<Field | null>(
    field === "venue" || field === "date" || field === "time" ? field : field ? "name" : null,
  );
  const [archiving, setArchive] = useState(false);
  const [message, setMessage] = useState(params.has("added") ? "Celebration added." : "");
  const archive = () => {
    edit(null);
    setArchive(true);
  };
  function close(msg?: string) {
    edit(null);
    setArchive(false);
    if (params.size) window.history.replaceState(null, "", "/events/" + e.id);
    if (msg) {
      setMessage(msg);
      router.refresh();
    }
  }
  const status = isCompleted(e, now)
    ? "Completed"
    : e.date && e.time && e.venue
      ? "Upcoming"
      : "Details pending";
  const subheading = "font-display text-headline-lg";
  const action = (key: Field, text: string) =>
    canManage && (
      <button
        className="focus-ring min-h-control cursor-pointer text-left text-label-lg text-primary hover:underline"
        onClick={() => edit(key)}
      >
        {text} <Icon name="arrow_forward" size={16} />
      </button>
    );
  const map =
    e.mapsLink ||
    (e.address ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(e.address) : "");
  return (
    <Workspace
      page="Celebrations"
      detail={e.name}
      wedding={wedding}
      profile={profile}
      today={now.date}
      actions={
        canManage && (
          <>
            <Button onClick={() => edit("name")} className="max-sm:!px-3" aria-label="Edit celebration">
              <Icon name="edit" />
              Edit<span className="hidden sm:inline">celebration</span>
            </Button>
            <EventMenu event={e} edit={() => edit("name")} archive={archive} />
          </>
        )
      }
    >
      <Link
        href="/events"
        className="focus-ring flex min-h-control items-center gap-2 text-primary lg:hidden"
      >
        <Icon name="arrow_back" />
        Celebrations
      </Link>
      {message && (
        <p className="rounded-md bg-sage-tint p-3" role="status">
          {message}
        </p>
      )}
      <section className={panel + " flex items-center gap-4 p-5 sm:p-6"}>
        <EventIcon name={e.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={heading}>{e.name}</h1>
            <span
              className={
                "rounded-full px-3 py-1 text-label-md " +
                (status === "Details pending" ? "bg-champagne" : "bg-sage-tint")
              }
            >
              {status}
            </span>
          </div>
          <p className="mt-1 text-on-surface-muted">
            {e.date ? formatDate(e.date, true) + " · " + timeRange(e) : "Date and time yet to be decided"}
          </p>
        </div>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[7fr_5fr] lg:gap-6">
        <section className={panel + " grid gap-5 p-5 sm:p-6 lg:col-start-2 lg:row-start-1"}>
          <h2 className={subheading}>Event details</h2>
          <Link
            href={"/guests?event=" + e.id}
            className="focus-ring flex min-h-control items-center gap-2 text-label-lg text-primary"
          >
            <Icon name="group" /> View guests &amp; RSVPs <Icon name="arrow_forward" />
          </Link>
          <Link
            href={"/gallery?event=" + e.id}
            className="focus-ring flex min-h-control items-center gap-2 text-label-lg text-primary"
          >
            <Icon name="photo_library" /> View celebration photos <Icon name="arrow_forward" />
          </Link>
          <div className="space-y-2 border-t border-outline pt-4">
            <h3 className="flex items-center gap-2 text-title-md">
              <Icon name="calendar_today" />
              Date &amp; time
            </h3>
            <p>{e.date ? weekday(e.date) + ", " + formatDate(e.date, true) : "Date undecided"}</p>
            <p>
              {timeRange(e)}
              {e.time && " IST"}
            </p>
            {(!e.date || !e.time) && action(e.date ? "time" : "date", "Set date and time")}
          </div>
          <div className="space-y-2 border-t border-outline pt-4">
            <h3 className="flex items-center gap-2 text-title-md">
              <Icon name="location_on" />
              Venue
            </h3>
            <p>{e.venue || "Venue undecided"}</p>
            {e.address && <p className="text-on-surface-muted">{e.address}</p>}
            {!e.venue && action("venue", "Add venue")}
            {map && (
              <div>
                <ButtonLink
                  variant="secondary"
                  className={secondary}
                  href={map}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open in Google Maps <Icon name="arrow_forward" />
                </ButtonLink>
              </div>
            )}
          </div>
        </section>
        <div className="grid gap-5 lg:col-start-1 lg:row-start-1 lg:gap-6">
          <section className={panel + " p-5 sm:p-6"}>
            <h2 className={subheading}>Planning</h2>
            <div className="mt-2 flex flex-wrap gap-x-5">
              {["Tasks", "Shopping", "Expenses", "Vendors", "Documents"].map((label) => (
                <Link
                  key={label}
                  href={"/" + label.toLowerCase() + "?event=" + e.id}
                  className="focus-ring inline-flex min-h-control items-center gap-1 text-label-lg text-primary"
                >
                  {label} <Icon name="arrow_forward" size={16} />
                </Link>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-3">
              {e.streamUrl ? (
                <a
                  className="focus-ring text-primary underline"
                  target="_blank"
                  rel="noreferrer"
                  href={e.streamUrl}
                >
                  {e.streamState} · YouTube ↗
                </a>
              ) : (
                <span>No live stream added</span>
              )}
              {action("streamUrl", e.streamUrl ? "Edit stream" : "Add live stream")}
            </div>
          </section>
          {sections.map(([key, title, cta, hint]) => (
            <section
              key={key}
              className={panel + " space-y-2 p-5 sm:p-6 " + (key === "notes" ? "!bg-warm-surface" : "")}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={subheading}>{title}</h2>
                {key === "notes" && (
                  <span className="rounded-full bg-surface px-3 py-1 text-label-md">Private to family</span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-on-surface-muted">
                {e[key] || (canManage ? hint : "No details added yet.")}
              </p>
              {!e[key] && action(key, cta)}
            </section>
          ))}
        </div>
      </div>
      <nav
        aria-label="Other celebrations"
        className="flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-4 text-label-lg text-primary"
      >
        {adjacent.previous && (
          <Link
            href={"/events/" + adjacent.previous}
            className="focus-ring inline-flex min-h-control items-center gap-1"
          >
            <Icon name="arrow_back" />
            Previous
          </Link>
        )}
        <Link href="/dashboard#celebrations" className="focus-ring inline-flex min-h-control items-center">
          Planned celebrations
        </Link>
        {adjacent.next && (
          <Link
            href={"/events/" + adjacent.next}
            className="focus-ring inline-flex min-h-control items-center gap-1"
          >
            Next
            <Icon name="arrow_forward" />
          </Link>
        )}
      </nav>
      {canManage && editing && (
        <EventEditor event={e} weddingId={wedding.id} focus={editing} close={close} archive={archive} />
      )}
      {canManage && archiving && (
        <StatusDialog event={e} close={() => close()} done={() => location.replace("/events?archived=1")} />
      )}
    </Workspace>
  );
}
