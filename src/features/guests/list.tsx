"use client";
import Image from "next/image";
import envelope from "@/features/weddings/assets/envelope.webp";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Workspace, useWeddingClock } from "@/features/workspace/workspace";
import { Avatar, Icon, inputClass, panel } from "@/features/weddings/shared";
import { canManageGuests, replies, sides, type Guest } from "@/lib/guests";
import { isCompleted, type ScheduleItem } from "@/lib/wedding";
import { GuestHeading, tones, type Shell } from "./summary";
import { GuestEditor } from "./editor";
import { LinkDialog, ReplyDialog } from "./actions";

import { ChatIcon, WhatsAppDialog } from "./whatsapp";
import { reminderDue, type MessageKind } from "@/lib/whatsapp";
import { ContactSource } from "./contact-source";
import { BulkGuests } from "./bulk";
import type { Contact } from "./contacts";

type Props = Shell & { googleClientId?: string; guests: Guest[]; events: ScheduleItem[] };
type Action =
  | { kind: "whatsapp"; initial: MessageKind; guest?: Guest }
  | { kind: "source" }
  | { kind: "import"; contacts: Contact[] }
  | { kind: "assign" }
  | { kind: "edit"; guest?: Guest }
  | { kind: "link"; guest: Guest }
  | { kind: "reply"; guest: Guest; event: ScheduleItem };

export function GuestList({ wedding, profile, guests, events, initial, googleClientId }: Props) {
  const now = useWeddingClock(initial);
  const router = useRouter();
  const params = useSearchParams();
  const eventId = params.get("event") ?? "";
  const status = params.get("status") ?? "";
  const [query, search] = useState("");
  const [side, setSide] = useState("");
  const mode = params.get("whatsapp");
  const [action, open] = useState<Action | null>(
    mode === "pending" || mode === "wedding" ? { kind: "whatsapp", initial: mode } : null,
  );
  const [message, setMessage] = useState("");
  const manage = canManageGuests(wedding.role);
  const selected = events.find((e) => e.id === eventId);
  const term = query.trim().toLowerCase();
  const matching = guests.filter(
    (g) =>
      (!term ||
        [g.name, g.group, g.relationship, g.phone, g.email].some((s) => s.toLowerCase().includes(term))) &&
      (!side || g.side === side) &&
      ((!eventId && !status) ||
        g.attendance.some((a) => (!eventId || a.eventId === eventId) && (!status || a.status === status))),
  );
  const columns =
    "md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.8fr)_14rem] md:items-center md:gap-4";
  const control = inputClass + " !bg-white !px-3 !text-body-sm";
  function filter(event: string, reply: string) {
    const next = new URLSearchParams();
    if (event) next.set("event", event);
    if (reply) next.set("status", reply);
    window.history.replaceState(null, "", "/guests" + (next.size ? "?" + next : ""));
  }
  function close(msg?: string) {
    if (msg && (action?.kind === "import" || (action?.kind === "edit" && !action.guest))) {
      search("");
      setSide("");
      filter("", "");
    }
    if (mode) window.history.replaceState(null, "", "/guests");
    open(null);
    setMessage(msg ?? "");
    router.refresh();
  }
  const importButton = (
    <Button variant="secondary" className="max-sm:!px-3" onClick={() => open({ kind: "source" })}>
      <Icon name="folder" />
      Import contacts
    </Button>
  );
  const add = (
    <Button className="max-sm:!px-3" onClick={() => open({ kind: "edit" })}>
      <Icon name="person_add" />
      Add guest
    </Button>
  );
  return (
    <Workspace
      page="Guests & RSVP"
      wedding={wedding}
      profile={profile}
      today={now.date}
      actions={manage && add}
    >
      <GuestHeading manage={manage} count={guests.length} />
      {message && (
        <p className="rounded-md bg-sage-tint p-3" role="status">
          {message}
        </p>
      )}
      {!guests.length ? (
        <section className={panel + " flex flex-col items-center gap-4 px-6 py-14 text-center"}>
          <Image src={envelope} alt="" className="w-52 rounded-[50%] mix-blend-multiply" sizes="210px" />
          <h2 className="font-display text-headline-lg">Your guest list is empty</h2>
          <p className="max-w-md text-on-surface-muted">
            {manage
              ? "Add a person or household, then choose which celebrations they’re invited to."
              : "An Admin or Manager can add the first guest."}
          </p>
          {manage && (
            <div className="flex flex-wrap justify-center gap-2">
              {importButton}
              {add}
            </div>
          )}
        </section>
      ) : (
        <>
          {manage && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {events.length > 0 && (
                <Button
                  disabled={!matching.length}
                  className="max-sm:!px-3"
                  variant="secondary"
                  onClick={() => open({ kind: "assign" })}
                >
                  Assign celebrations
                </Button>
              )}
              {importButton}
              <Button
                disabled={!matching.length}
                className="max-sm:w-full"
                onClick={() =>
                  open({ kind: "whatsapp", initial: status === "pending" ? "pending" : "invite" })
                }
              >
                <ChatIcon />
                WhatsApp
              </Button>
            </div>
          )}
          {manage && matching.some((g) => g.attendance.length) && reminderDue(wedding.date, now.date) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-warm-surface px-4 py-2 text-body-md">
              <span>It’s time for a wedding reminder, including guests who already replied.</span>
              <Button variant="ghost" onClick={() => open({ kind: "whatsapp", initial: "wedding" })}>
                Review reminders <Icon name="arrow_forward" />
              </Button>
            </div>
          )}
          <section className={panel + " min-w-0 shadow-card"}>
            <div className="grid grid-cols-2 gap-2.5 p-4 sm:p-5 md:grid-cols-[2fr_1.2fr_1fr_1fr]">
              <label className="relative flex min-w-0 items-center max-md:col-span-2">
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 text-on-surface-muted"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <circle cx="10" cy="10" r="7" />
                  <path d="m15 15 6 6" />
                </svg>
                <input
                  className={inputClass + " !bg-white !pl-10"}
                  type="search"
                  aria-label="Search guests"
                  placeholder="Search guests, groups or contacts"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                className={control + " max-md:col-span-2"}
                aria-label="Celebration"
                value={eventId}
                onChange={(e) => filter(e.target.value, status)}
              >
                <option value="">All celebrations</option>
                {eventId && !selected && <option value={eventId}>Unavailable celebration</option>}
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
              <select
                className={control}
                aria-label="Side"
                value={side}
                onChange={(e) => setSide(e.target.value)}
              >
                <option value="">Any side</option>
                {Object.entries(sides).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                className={control}
                aria-label="RSVP status"
                value={status}
                onChange={(e) => filter(eventId, e.target.value)}
              >
                <option value="">All replies</option>
                {Object.entries(replies).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {(term || status || side || eventId) && (
              <div className="flex min-h-control items-center justify-between gap-2 px-5 pb-2 text-body-sm">
                <p aria-live="polite">
                  {matching.length} of {guests.length} {guests.length === 1 ? "entry" : "entries"}
                </p>
                <button
                  className="focus-ring cursor-pointer py-2 text-label-lg text-primary underline"
                  onClick={() => {
                    search("");
                    setSide("");
                    filter("", "");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
            <div
              aria-hidden="true"
              className={
                "hidden border-y border-outline bg-[#f8f7f2] px-5 py-3 text-[11px] font-semibold tracking-[.1em] text-on-surface-muted uppercase " +
                columns
              }
            >
              <span>Guest</span>
              <span>Side &amp; group</span>
              <span>Celebrations</span>
              <span className="text-right">Actions</span>
            </div>
            {!matching.length && (
              <p className="p-8 text-center text-on-surface-muted">No guests match these filters.</p>
            )}
            <ul className="divide-y divide-outline max-md:border-t max-md:border-outline">
              {matching.map((g, i) => (
                <li
                  key={g.id}
                  className={
                    "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 p-4 transition-colors hover:bg-[#fbfbf8] sm:px-5 md:py-5 " +
                    columns
                  }
                >
                  <button
                    className="focus-ring flex min-w-0 cursor-pointer items-center gap-3 text-left hover:text-primary"
                    onClick={() => open({ kind: "edit", guest: g })}
                  >
                    <Avatar name={g.name.replace(/\s+(?:and|&)\s+/gi, " ")} index={i} />
                    <span className="min-w-0">
                      <strong className="block text-[15px] leading-5 font-semibold">{g.name}</strong>
                      {(g.phone || g.email) && (
                        <span className="mt-1 block text-body-sm text-on-surface-muted">
                          {g.phone || g.email}
                        </span>
                      )}
                    </span>
                  </button>
                  <div className="flex min-w-0 flex-wrap gap-x-1.5 text-body-sm text-on-surface-muted max-md:col-span-2 md:block">
                    <span className="font-medium text-on-surface">{sides[g.side]}</span>
                    {(g.group || g.relationship) && (
                      <span className="md:mt-1 md:block">
                        <span className="md:hidden">· </span>
                        {[g.group, g.relationship].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-wrap gap-1.5 max-md:col-span-2">
                    {!g.attendance.length && (
                      <span className="text-body-sm text-on-surface-muted">No celebrations selected</span>
                    )}
                    {events.map((event) => {
                      const reply = g.attendance.find((a) => a.eventId === event.id);
                      if (!reply || (eventId && eventId !== event.id) || (status && status !== reply.status))
                        return null;
                      const label =
                        event.name +
                        " · " +
                        replies[reply.status] +
                        (reply.attendeeCount ? " (" + reply.attendeeCount + ")" : "");
                      return (
                        <button
                          key={event.id}
                          aria-label={label}
                          title={label}
                          onClick={() => open({ kind: "reply", guest: g, event })}
                          className={
                            "focus-ring inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-left text-[12px] font-medium hover:underline " +
                            (reply.status === "accepted"
                              ? "bg-sage-tint text-primary-hover"
                              : reply.status === "declined"
                                ? "bg-rose-tint text-error"
                                : "bg-warning-container text-warning")
                          }
                        >
                          <span className={"size-1.5 shrink-0 rounded-full " + tones[reply.status]} />
                          <span>
                            {event.name} ·{" "}
                            {reply.status === "accepted"
                              ? reply.attendeeCount + " going"
                              : replies[reply.status]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-end gap-2 text-label-lg text-primary max-md:col-span-2 max-md:mt-1">
                    {manage && !!g.attendance.length && g.phone && (
                      <button
                        className="focus-ring grid size-11 shrink-0 cursor-pointer place-items-center rounded-control bg-sage-tint text-primary-hover hover:bg-primary hover:text-white"
                        aria-label={"WhatsApp " + g.name}
                        title="WhatsApp"
                        onClick={() => open({ kind: "whatsapp", guest: g, initial: "invite" })}
                      >
                        <ChatIcon />
                      </button>
                    )}
                    {manage && (!!g.attendance.length || g.linkExpires) && (
                      <button
                        className="focus-ring inline-flex min-h-control cursor-pointer items-center justify-center gap-2 rounded-control border border-outline bg-white px-3 text-[13px] font-medium whitespace-nowrap hover:border-primary max-md:flex-1"
                        onClick={() => open({ kind: "link", guest: g })}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path d="m9 15 6-6M6 13l-1 1a4 4 0 0 0 6 6l4-4a4 4 0 0 0 0-6M18 11l1-1a4 4 0 0 0-6-6L9 8a4 4 0 0 0 0 6" />
                        </svg>
                        RSVP link
                      </button>
                    )}
                    <button
                      aria-label={(manage ? "Edit " : "View ") + g.name}
                      className="focus-ring grid size-11 shrink-0 cursor-pointer place-items-center rounded-control border border-outline bg-white text-on-surface-muted hover:border-primary"
                      onClick={() => open({ kind: "edit", guest: g })}
                    >
                      {manage ? <Icon name="edit" /> : "View"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {manage && action?.kind === "whatsapp" && (
        <WhatsAppDialog
          guests={action.guest ? [action.guest] : matching}
          filtered={!action.guest && matching.length !== guests.length}
          openEvents={new Set(events.filter((e) => !isCompleted(e, now)).map((e) => e.id))}
          initial={action.initial}
          today={now.date}
          date={wedding.date}
          close={close}
        />
      )}
      {manage && action?.kind === "source" && (
        <ContactSource
          clientId={googleClientId}
          close={() => open(null)}
          review={(contacts) => open({ kind: "import", contacts })}
        />
      )}
      {manage && (action?.kind === "import" || action?.kind === "assign") && (
        <BulkGuests
          weddingId={wedding.id}
          guests={action.kind === "assign" ? matching : guests}
          events={events}
          contacts={action.kind === "import" ? action.contacts : undefined}
          close={close}
        />
      )}
      {action?.kind === "edit" && (
        <GuestEditor
          wedding={wedding}
          guest={action.guest}
          events={events}
          selected={selected}
          close={close}
        />
      )}
      {action?.kind === "reply" && <ReplyDialog {...action} close={close} />}
      {action?.kind === "link" && manage && (
        <LinkDialog wedding={wedding} guest={action.guest} close={close} />
      )}
    </Workspace>
  );
}
