"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Feedback } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { invitationName, rsvpByteLimit } from "@/lib/guests";
import { formatDate } from "@/lib/wedding";
import { ReplyFields, schedule, type Invitation } from "./reply";
import hands from "./assets/wedding-hands.webp";

function Lotus() {
  return (
    <svg
      aria-hidden="true"
      width="70"
      height="39"
      viewBox="0 0 70 39"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M35 32C25 22 27 13 35 3c8 10 10 19 0 29Zm0 0C23 32 15 24 13 10c7 1 13 4 16 9m6 13c12 0 20-8 22-22-7 1-13 4-16 9" />
      <path d="M35 32C24 38 12 33 3 21c6-1 10-1 15 1m17 10c11 6 23 1 32-11-6-1-10-1-15 1M22 13l1-8 7 6m18 2-1-8-7 6" />
      <circle cx="35" cy="19" r="1.6" fill="currentColor" />
    </svg>
  );
}

function Cover({ invite }: { invite: Invitation }) {
  const dates = [...new Set(invite.events.filter((e) => !e.closed).map((e) => e.date))];
  const when = dates.length === 1 && dates[0] ? formatDate(dates[0], true) : "";
  return (
    <header className="relative isolate flex min-h-[clamp(325px,106vw,530px)] flex-col justify-end bg-[#370e12] px-8 pt-40 pb-10 text-center text-[#fff9e8] lg:sticky lg:top-0 lg:min-h-svh lg:self-start lg:px-12 lg:pt-[45svh] lg:pb-[13svh]">
      <Image
        src={hands}
        alt=""
        fill
        preload
        placeholder="blur"
        sizes="(min-width: 1024px) 46vw, 100vw"
        className="-z-20 object-cover object-[center_35%] lg:object-center"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#210608]/95 via-[#350e10]/35 to-transparent" />
      <div
        className="pointer-events-none absolute inset-3 border border-[#f3d597]/60 lg:inset-6"
        aria-hidden="true"
      >
        {[
          "left-0 top-0",
          "right-0 top-0 rotate-90",
          "right-0 bottom-0 rotate-180",
          "bottom-0 left-0 -rotate-90",
        ].map((pos) => (
          <svg
            key={pos}
            className={"absolute size-12 text-[#f1d198] sm:size-16 " + pos}
            viewBox="0 0 60 60"
            fill="none"
            stroke="currentColor"
          >
            <path d="M0 46Q9 42 9 28Q9 9 28 9Q42 9 46 0M0 36Q3 18 18 18Q18 3 36 0M0 0Q19 3 18 18Q3 19 0 0Z" />
          </svg>
        ))}
      </div>
      <p className="text-[11px] font-medium tracking-[0.33em] uppercase">The wedding of</p>
      <h1 className="my-3 font-display text-[clamp(2.8rem,8vw,5rem)] leading-[1.06] text-balance lg:text-[clamp(3.6rem,5.9vw,7rem)]">
        {invite.bride} <span className="text-[0.8em] text-[#f8d490]">&amp;</span> {invite.groom}
      </h1>
      {when && <p className="text-sm tracking-[0.08em] text-[#fff5d9] sm:text-base">{when}</p>}
    </header>
  );
}

export function PublicRsvp({ invitation, token }: { invitation: Invitation; token: string }) {
  const { run, pending, error, setError } = useRequest((problem) => {
    if (problem.code === "NOT_FOUND")
      return "This invitation has changed or expired. Please ask the family for a new link.";
  });
  const [saved, setSaved] = useState(invitation);
  const [done, setDone] = useState(false);
  const [editing, setEditing] = useState(invitation.events.some((e) => !e.closed && e.status === "pending"));
  const panel = useRef<HTMLDivElement>(null);
  const available = saved.events.filter((e) => !e.closed);
  const answered = available.filter((e) => e.status !== "pending").length;

  async function submit(form: HTMLFormElement) {
    if (pending) return;
    const data = new FormData(form);
    const replies = available.flatMap((event) => {
      const eventId = event.eventId;
      const status = data.get(eventId);
      if (status !== "accepted" && status !== "declined") return [];
      const attendeeCount = status === "accepted" ? Number(data.get(eventId + "-count")) : 0;
      const message = String(data.get(eventId + "-message") ?? "").trim();
      if (status === event.status && attendeeCount === event.attendeeCount && !message) return [];
      return [{ eventId, status, attendeeCount, message } as const];
    });
    if (!replies.length) {
      setError(
        answered
          ? "Choose a new response or update a headcount before saving."
          : "Please choose a response for at least one celebration.",
      );
      return;
    }
    const body = { replies, version: saved.version };
    if (new TextEncoder().encode(JSON.stringify(body)).byteLength > rsvpByteLimit) {
      setError("Please save fewer notes at a time. Your replies haven’t been submitted.");
      return;
    }
    const result = await run("public/rsvp/" + token, body);
    if (!result?.version) return;
    setSaved({
      ...saved,
      version: result.version,
      events: saved.events.map((e) => {
        const change = replies.find((r) => r.eventId === e.eventId);
        return change ? { ...e, status: change.status, attendeeCount: change.attendeeCount } : e;
      }),
    });
    setDone(true);
    setEditing(false);
    panel.current?.focus();
    panel.current?.scrollIntoView({ block: "start" });
  }
  const action =
    "focus-ring flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#762d32] px-5 text-[15px] font-medium tracking-wide text-white transition-colors hover:bg-[#592025] disabled:opacity-65";
  return (
    <main className="min-h-svh bg-[#fcf8f0] wrap-anywhere text-[#422e28] lg:grid lg:grid-cols-[46%_1fr]">
      <Cover invite={invitation} />
      <div className="mx-auto flex w-full min-w-0 max-w-[660px] flex-col justify-center px-4 py-9 sm:px-10 sm:py-14 lg:py-[6vh]">
        <div ref={panel} tabIndex={-1} className="scroll-mt-6 text-center outline-none">
          <div className="flex items-center justify-center gap-4 text-[#ab7a40]">
            <span className="h-px w-12 bg-current opacity-60" />
            <Lotus />
            <span className="h-px w-12 bg-current opacity-60" />
          </div>
          <h2 className="mt-4 font-display text-[clamp(2.05rem,3.3vw,3rem)] leading-[1.1] text-balance text-[#6a262a]">
            Dear {invitationName(invitation.guestName)},
          </h2>
          {!available.length ? (
            <p role="status" className="mt-4">
              RSVPs have closed for these celebrations.
            </p>
          ) : editing ? (
            <p className="mx-auto mt-4 max-w-[29rem] text-[15px] leading-6 text-pretty text-[#664d42]">
              We’d love to have you with us as we celebrate our wedding. Please let us know which celebrations
              you’ll join and how many of you are coming to each.
            </p>
          ) : (
            <p role="status" className="mt-4 text-base">
              {done ? "Thank you for your RSVP!" : "Thank you for getting back to us!"}{" "}
              {answered < available.length
                ? "You can return to this link to finish your replies."
                : "We’ve saved your replies."}
            </p>
          )}
        </div>
        <div className="my-6 flex items-center gap-4 text-[11px] font-semibold tracking-[.22em] text-[#895d35] uppercase before:h-px before:flex-1 before:bg-[#e4d2b8] after:h-px after:flex-1 after:bg-[#e4d2b8]">
          {editing ? "Your RSVP" : "Your replies"}
        </div>
        {editing ? (
          <form
            onChange={() => setError("")}
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
          >
            <fieldset disabled={pending} className="grid min-w-0 gap-4">
              {available.map((e) => (
                <ReplyFields key={e.eventId} event={e} />
              ))}
              <Feedback error={error} />
              <button type="submit" className={action + " mt-2"}>
                {pending ? "Saving…" : answered ? "Save my replies" : "Send my RSVP"}
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <path d="M3 12h17m-7-7 7 7-7 7" />
                </svg>
              </button>
            </fieldset>
            <p className="mt-3 text-center text-[13px] text-[#786154]">
              You can change your replies using this invitation.
            </p>
          </form>
        ) : (
          <>
            <ul className="mb-6 divide-y divide-[#e7d9c6]">
              {saved.events.map((e) => (
                <li key={e.eventId} className="flex flex-wrap items-center justify-between gap-2 py-4">
                  <div>
                    <span className="font-display text-2xl">{e.name}</span>
                    <p className="text-[13px] text-[#786154]">{schedule(e)}</p>
                  </div>
                  <span>
                    {e.closed && "Closed · "}
                    {e.status === "accepted"
                      ? e.attendeeCount + " attending"
                      : e.status === "declined"
                        ? "Can’t attend"
                        : e.closed
                          ? "No reply"
                          : "Awaiting reply"}
                  </span>
                </li>
              ))}
            </ul>
            {!!available.length && (
              <button className={action} onClick={() => setEditing(true)}>
                Edit replies
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
