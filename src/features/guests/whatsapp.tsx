import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { useRequest } from "@/features/weddings/client";
import { Avatar, Feedback, Icon, inputClass } from "@/features/weddings/shared";
import type { Guest } from "@/lib/guests";
import { formatDate, weddingClock } from "@/lib/wedding";
import { lastShared, messageKinds, reminderDue, whatsappPhone, type MessageKind } from "@/lib/whatsapp";

export function ChatIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M3.6 16.5A9.5 9.5 0 1 1 7.5 20.4L2 22z" />
      <path
        d="M8.1 7.2q.9-.6 1.4.4l1 2-1.1 1.3q1 2.1 3.7 3.4l1.2-1.4 2.5 1.2q.6.4 0 1.7c-.9 2-4.7.5-7.2-2.1s-3-5.2-1.5-6.5Z"
        strokeWidth="1.4"
      />
    </svg>
  );
}

const titles = { invite: "Invitations", pending: "Pending RSVPs", wedding: "Wedding reminder" };
const descriptions = {
  invite: "Each preview creates or reuses a private RSVP link. Existing links stay valid.",
  pending: "Follow up only on unanswered celebrations. Includes households you haven’t messaged yet.",
  wedding:
    "A date reminder for every invited household, including guests who accepted or declined. No RSVP request.",
};
const checkbox = "focus-ring size-[18px] shrink-0 cursor-pointer accent-primary";
type Props = {
  guests: Guest[];
  openEvents: Set<string>;
  filtered: boolean;
  initial: MessageKind;
  today: string;
  date: string | null;
  close: (message?: string) => void;
};
const invited = (g: Guest) => g.attendance.length > 0;

export function WhatsAppDialog({ guests, openEvents, filtered, initial, today, date, close }: Props) {
  const waitingCount = (g: Guest) =>
    g.attendance.filter((a) => a.status === "pending" && openEvents.has(a.eventId)).length;
  const waiting = (g: Guest) => waitingCount(g) > 0;
  const eligible = (g: Guest, mode: MessageKind) =>
    mode === "wedding" ? invited(g) : g.attendance.some((a) => openEvents.has(a.eventId));
  function unavailable(g: Guest, mode: MessageKind) {
    if (!invited(g)) return "Assign a celebration first";
    if (!eligible(g, mode)) return "All celebrations have ended";
    if (!whatsappPhone(g.phone)) return "Check mobile number and country code";
    return "";
  }
  const [kind, choose] = useState(initial);
  const [selected, setSelected] = useState(
    () => new Set(guests.length === 1 && !unavailable(guests[0], initial) ? [guests[0].id] : []),
  );
  const [query, search] = useState("");
  const [queue, setQueue] = useState<Guest[]>([]);
  const [index, setIndex] = useState(0);
  const [sent, setSent] = useState(0);
  const [draft, setDraft] = useState<{ message: string; phone: string; version: number; url?: string }>();
  const [proof, setProof] = useState<string>();
  const { run, pending, error, setError } = useRequest();
  const due = reminderDue(date, today);
  const locked = kind === "wedding" && !due;
  const recipient = queue[index];
  const audience = kind === "pending" ? guests.filter(waiting) : guests;
  const term = query.trim().toLowerCase();
  const visible = audience.filter(
    (g) => !term || [g.name, g.group, g.phone].some((s) => s.toLowerCase().includes(term)),
  );
  const ready = visible.filter((g) => !unavailable(g, kind));
  const last = (g: Guest) => lastShared(g, kind, date);
  const outstanding = ready.filter((g) => !last(g));
  const picked = audience.filter((g) => selected.has(g.id) && !unavailable(g, kind));
  const previously = picked.filter(last).length;

  function finish(count = sent) {
    close(queue.length ? count + " of " + queue.length + " messages marked sent." : undefined);
  }
  function select(rows: Guest[], on: boolean) {
    const next = new Set(selected);
    for (const row of rows) {
      if (on) next.add(row.id);
      else next.delete(row.id);
    }
    setSelected(next);
  }
  async function prepare(items: Guest[], i: number, count: number) {
    if (i >= items.length) {
      finish(count);
      return;
    }
    const g = items[i];
    setIndex(i);
    setDraft(undefined);
    setProof(undefined);
    const data = await run("guests/" + g.id + "/whatsapp", {
      action: "prepare",
      kind,
      version: g.version,
      weddingDate: date,
      previous: g.shared?.[kind] ?? null,
    });
    if (data?.message && data.phone && data.version !== undefined)
      setDraft({ message: data.message, phone: data.phone, version: data.version, url: data.url });
  }
  function request(action: "open" | "confirm", version: number) {
    return run("guests/" + recipient.id + "/whatsapp", {
      action,
      kind,
      version,
      weddingDate: date,
      previous: version === recipient.version ? (recipient.shared?.[kind] ?? null) : null,
      ...(action === "confirm" && { proof }),
    });
  }
  async function openChat() {
    if (!draft || pending) return;
    // Reserve a blank tab during the click so popup blockers do not interfere.
    // No contact or invitation leaves the site until the server rechecks it.
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      setError("Allow pop-ups for this site to open WhatsApp.");
      return;
    }
    tab.opener = null;
    tab.document.body.textContent = "Checking invitation…";
    const result = await request("open", draft.version);
    if (!result?.proof || result.phone !== draft.phone || result.message !== draft.message) {
      tab.close();
      if (result) setError("This message changed. Close and reopen to review the latest details.");
      return;
    }
    if (tab.closed) return;
    const link = tab.document.createElement("a");
    link.rel = "noreferrer";
    link.href = "https://wa.me/" + result.phone + "?text=" + encodeURIComponent(result.message);
    link.click();
    setProof(result.proof);
  }
  async function confirm() {
    if (!draft || !proof || pending) return;
    const result = await request("confirm", draft.version);
    if (!result) return;
    setSent(sent + 1);
    await prepare(queue, index + 1, sent + 1);
  }

  if (recipient)
    return (
      <Dialog
        title={titles[kind]}
        pending={pending}
        close={() => finish()}
        description={"WhatsApp · " + (index + 1) + " of " + queue.length + " · " + sent + " marked sent"}
      >
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-sage-tint">
          <div className="h-full bg-primary" style={{ width: (100 * (index + 1)) / queue.length + "%" }} />
        </div>
        <div className="mb-4 flex items-center gap-3">
          <Avatar name={recipient.name} index={index} />
          <div>
            <strong>{recipient.name}</strong>
            <p className="text-body-sm text-on-surface-muted">
              {draft ? "+" + draft.phone : recipient.phone}
            </p>
          </div>
        </div>
        <Feedback error={error} />
        {draft ? (
          <div className="space-y-3">
            <div className="rounded-lg bg-sage-tint p-3">
              <p className="rounded-lg rounded-tl-none bg-white p-4 text-body-md whitespace-pre-wrap shadow-card">
                {draft.url && draft.message.endsWith(draft.url) ? (
                  <>
                    {draft.message.slice(0, -draft.url.length)}
                    <a
                      className="focus-ring font-medium wrap-anywhere text-[#125b99] underline underline-offset-2"
                      href={draft.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open invitation and RSVP"
                    >
                      {draft.url}
                    </a>
                  </>
                ) : (
                  draft.message
                )}
              </p>
            </div>
            {draft.url && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(draft.url).hostname) && (
              <p className="rounded-control bg-warning-container p-3 text-body-sm text-warning">
                Local preview only. Guests can’t open this RSVP link on another device. Use a public app URL
                before sending real invitations.
              </p>
            )}
            <p className="text-body-sm text-on-surface-muted">
              Check the number, press Send in WhatsApp, then return here to mark it sent. WhatsApp doesn’t
              report delivery to this app.
            </p>
            <Button className="w-full" disabled={pending} onClick={openChat}>
              <ChatIcon />
              Open WhatsApp
            </Button>
            {proof && (
              <Button className="w-full" variant="secondary" disabled={pending} onClick={confirm}>
                {index + 1 === queue.length ? "Mark sent & finish" : "Mark sent & next"}
              </Button>
            )}
          </div>
        ) : pending ? (
          <p role="status">Preparing your message…</p>
        ) : (
          <Button className="w-full" variant="secondary" onClick={() => prepare(queue, index, sent)}>
            Try again
          </Button>
        )}
        <div className="mt-3 flex justify-between">
          <Button variant="ghost" disabled={pending} onClick={() => finish()}>
            Pause
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => prepare(queue, index + 1, sent)}>
            Skip <Icon name="arrow_forward" />
          </Button>
        </div>
      </Dialog>
    );

  const all = ready.length > 0 && ready.every((g) => selected.has(g.id));
  return (
    <Dialog
      wide
      title="WhatsApp messages"
      close={() => close()}
      description={
        filtered
          ? "Using the filtered guest list. Each message opens in a private WhatsApp chat."
          : "Choose a group, then send each personal message in its own WhatsApp chat."
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain text-body-md">
        <div className="grid grid-cols-3 gap-2">
          {messageKinds.map((key) => (
            <button
              key={key}
              aria-pressed={kind === key}
              className="focus-ring flex min-h-20 cursor-pointer flex-col items-start justify-between gap-1 rounded-md border border-outline p-2.5 text-left text-body-sm font-medium hover:bg-canvas aria-pressed:border-primary aria-pressed:bg-sage-tint sm:p-3"
              onClick={() => {
                if (key === kind) return;
                choose(key);
                search("");
                setSelected(
                  new Set(guests.length === 1 && !unavailable(guests[0], key) ? [guests[0].id] : []),
                );
              }}
            >
              <span>{titles[key]}</span>
              <strong className="text-lg text-primary-hover">
                {key === "pending"
                  ? guests.filter(waiting).length
                  : key === "wedding" && !due
                    ? "1–3 days"
                    : guests.filter((g) => eligible(g, key)).length}
              </strong>
            </button>
          ))}
        </div>
        <p className="my-3 rounded-control bg-warm-surface p-3 text-body-sm">{descriptions[kind]}</p>
        {locked ? (
          <div className="py-10 text-center">
            <Icon name="event" size={28} />
            <h3 className="mt-2 font-display text-headline-lg">
              {date ? formatDate(date, true) : "Wedding date undecided"}
            </h3>
            <p className="mt-2 text-on-surface-muted">
              {!date
                ? "Set your wedding date first."
                : date <= today
                  ? "The reminder window has closed."
                  : "Available on the three days before the wedding, in India time."}
            </p>
          </div>
        ) : (
          <>
            <input
              type="search"
              className={inputClass + " !bg-white"}
              value={query}
              placeholder="Search households, groups or numbers"
              aria-label="Search recipients"
              onChange={(e) => search(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <label className="flex min-h-10 cursor-pointer items-center gap-2">
                <input
                  className={checkbox}
                  type="checkbox"
                  checked={all}
                  disabled={!ready.length}
                  onChange={() => select(ready, !all)}
                />
                Select all {ready.length} {term ? "matches" : "available"}
              </label>
              <button
                className="focus-ring min-h-10 font-medium text-primary underline enabled:cursor-pointer disabled:no-underline disabled:opacity-60"
                disabled={!outstanding.length}
                onClick={() => {
                  setSelected(new Set(outstanding.map((g) => g.id)));
                }}
              >
                Only unsent ({outstanding.length})
              </button>
            </div>
            {!visible.length && (
              <p className="p-5 text-center text-on-surface-muted">
                {term ? "No households match your search." : "No pending replies."}
              </p>
            )}
            <ul className="divide-y divide-outline border-y border-outline">
              {visible.map((guest, i) => {
                const issue = unavailable(guest, kind);
                const when = last(guest);
                return (
                  <li key={guest.id}>
                    <label className="flex cursor-pointer items-center gap-3 py-3 has-disabled:cursor-default">
                      <input
                        className={checkbox}
                        type="checkbox"
                        checked={selected.has(guest.id)}
                        aria-label={"Message " + guest.name}
                        disabled={!!issue}
                        onChange={(e) => select([guest], e.target.checked)}
                      />
                      <span className="max-sm:hidden">
                        <Avatar name={guest.name} index={i} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block">{guest.name}</strong>
                        <span className="text-body-sm text-on-surface-muted">
                          {[guest.phone, guest.group].filter(Boolean).join(" · ")}
                        </span>
                        {issue && <span className="block text-body-sm text-warning">{issue}</span>}
                      </span>
                      {!issue && (
                        <span
                          className={
                            "max-w-[40%] rounded-control px-2 py-1 text-right text-xs " +
                            (when ? "bg-sage-tint text-primary" : "bg-canvas text-on-surface-muted")
                          }
                        >
                          {when
                            ? "Marked sent · " + formatDate(weddingClock(new Date(when)).date)
                            : kind === "pending"
                              ? waitingCount(guest) + " pending"
                              : "Unsent"}
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-3">
        <p className="text-body-md font-medium">
          {picked.length} selected
          {previously > 0 && (
            <span className="block text-body-sm text-warning">{previously} previously marked sent</span>
          )}
        </p>
        <Button
          disabled={!picked.length || locked || pending}
          onClick={() => {
            setQueue(picked);
            void prepare(picked, 0, 0);
          }}
        >
          <ChatIcon />
          Review messages
        </Button>
      </div>
    </Dialog>
  );
}
