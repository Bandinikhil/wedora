import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { useRequest } from "@/features/weddings/client";
import { Feedback, inputClass, Icon } from "@/features/weddings/shared";
import { EventIcon } from "@/features/events/celebrations";
import { invitationName, replies, type Guest } from "@/lib/guests";
import { formatDate, type ScheduleItem } from "@/lib/wedding";
import hands from "./assets/wedding-hands.webp";
import type { Shell } from "./summary";

type Props = { guest: Guest; close: (message?: string) => void };

export function ReplyDialog({ guest, event, close }: Props & { event: ScheduleItem }) {
  const reply = guest.attendance.find((a) => a.eventId === event.id)!;
  return (
    <Dialog title={guest.name} description="RSVP details" close={() => close()}>
      <div className="flex items-center gap-3">
        <EventIcon name={event.name} />
        <div className="flex-1">
          <h3 className="text-title-md">{event.name}</h3>
          <p className="text-on-surface-muted">{replies[reply.status]}</p>
        </div>
        {reply.attendeeCount > 0 && (
          <span className="rounded-md bg-sage-tint px-3 py-2 font-medium">
            {reply.attendeeCount} attending
          </span>
        )}
      </div>
      {reply.message && (
        <blockquote className="mt-4 rounded-md bg-warm-surface p-4 whitespace-pre-wrap">
          {reply.message}
        </blockquote>
      )}
      {reply.status === "pending" && (
        <p className="mt-4 text-on-surface-muted">Waiting for a reply from {guest.name}.</p>
      )}
    </Dialog>
  );
}

export function LinkDialog({ guest, wedding, close }: Props & { wedding: Shell["wedding"] }) {
  const { run, pending, error } = useRequest();
  const [url, setUrl] = useState("");
  const [feedback, setFeedback] = useState("");
  async function update(action: "issue" | "revoke") {
    const result = await run("guests/" + guest.id + "/rsvp-link", { action, version: guest.version });
    if (result?.url) setUrl(result.url);
    else if (result) close(result.message);
  }
  const recipient = invitationName(guest.name);
  const invitation =
    "Dear " +
    recipient +
    ",\n\nWe’d love to have you with us as we celebrate our wedding! Please let us know which celebrations you can join and how many of you will be there." +
    "\n\nWith love,\n" +
    wedding.bride +
    " & " +
    wedding.groom +
    "\n\nView your invitation and RSVP\n" +
    url;
  async function copy(withGreeting: boolean) {
    try {
      await navigator.clipboard.writeText(withGreeting ? invitation : url);
      setFeedback(withGreeting ? "Invitation and link copied." : "Link copied.");
    } catch {
      setFeedback("Select the link to copy it manually.");
    }
  }
  return (
    <Dialog title={url ? "Share invitation" : "Private RSVP link"} close={() => close()} pending={pending}>
      <div className="overflow-hidden rounded-md border border-outline bg-[#fcf8f0] text-center">
        <div className="relative h-28">
          <Image src={hands} alt="" fill sizes="440px" className="object-cover object-[center_26%]" />
        </div>
        <div className="px-4 py-4 text-[#6a262a]">
          <p className="text-label-md">A wedding invitation for</p>
          <p className="mt-1 font-display text-[26px] leading-tight">{recipient}</p>
          <p className="mt-2 text-body-sm">
            From {wedding.bride} &amp; {wedding.groom}
          </p>
        </div>
      </div>
      {url ? (
        <div className="mt-4 grid gap-3">
          <p className="text-body-sm text-on-surface-muted">
            Copy before closing. This link is shown only once.
          </p>
          <input
            aria-label="RSVP URL"
            className={inputClass}
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring py-1 text-center text-label-lg text-primary underline underline-offset-2"
          >
            Open invitation and RSVP
          </a>
          <Button onClick={() => copy(true)}>
            <Icon name="mail" />
            Copy invitation and link
          </Button>
          <Button variant="secondary" onClick={() => copy(false)}>
            Copy link only
          </Button>
          {feedback && (
            <p role="status" className="text-center text-primary">
              {feedback}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 grid gap-4">
          <p className="text-body-sm text-on-surface-muted">
            Anyone with this link can see the names on the invitation and reply for the selected celebrations.
            Share it privately. It expires in 30 days.
          </p>
          {guest.linkExpires && (
            <p className="rounded-control bg-warning-container p-3 text-body-sm text-warning">
              The current link expires on {formatDate(guest.linkExpires.slice(0, 10))} UTC. Replacing it
              disables it immediately.
            </p>
          )}
          <Feedback error={error} />
          {!!guest.attendance.length && (
            <Button disabled={pending} onClick={() => update("issue")}>
              {guest.linkExpires ? "Replace link" : "Create link"}
            </Button>
          )}
          {guest.linkExpires && (
            <Button variant="secondary" disabled={pending} onClick={() => update("revoke")}>
              Disable link
            </Button>
          )}
        </div>
      )}
    </Dialog>
  );
}
