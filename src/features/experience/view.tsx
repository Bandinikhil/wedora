"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { timeRange } from "@/features/events/celebrations";
import { useWeddingClock } from "@/features/workspace/workspace";
import { daysUntil, formatDate, type weddingClock } from "@/lib/wedding";
import type { Couple, Design, GuestEvent } from "@/lib/experience";
import mandap from "@/features/weddings/assets/mandap.webp";
import envelope from "@/features/weddings/assets/envelope.webp";
import wreath from "@/features/weddings/assets/wreath.webp";

export const styles = {
  Jasmine: "bg-[#edf3ea] text-[#254638] border-[#8aa395]",
  Marigold: "bg-[#fff4dc] text-[#69391e] border-[#ce9941]",
  Rose: "bg-[#f9eeeb] text-[#732e40] border-[#c58f9a]",
};
function Rsvp() {
  const [error, set] = useState("");
  const link = useRef<HTMLInputElement>(null);
  function openRsvp() {
    const url = URL.parse(link.current?.value.trim() ?? "");
    if (!url || url.origin !== window.location.origin || !/^\/rsvp\/[\w-]{43}$/.test(url.pathname))
      return set("Paste the personal RSVP link the family sent you.");
    location.assign(url.pathname);
  }
  return (
    <details className="mx-auto mt-7 max-w-md rounded-md bg-white/75 p-4 text-on-surface">
      <summary className="focus-ring cursor-pointer font-display text-headline-md">
        RSVP with a personal link
      </summary>
      {/* A native form submission could put the household link in the public page URL. */}
      <div className="mt-3 space-y-3 text-left">
        <p>Each household has its own link. If you haven’t received yours, please ask the family.</p>
        <noscript>Open the link directly from the family’s message to RSVP.</noscript>
        <Input
          ref={link}
          label="Personal RSVP link"
          required
          type="url"
          autoComplete="off"
          error={error}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) openRsvp();
          }}
        />
        <Button onClick={openRsvp}>Open my RSVP</Button>
      </div>
    </details>
  );
}
export function GuestView({
  couple,
  design,
  events,
  initial,
  preview = false,
}: {
  couple: Couple;
  design: Design;
  events: GuestEvent[];
  initial: ReturnType<typeof weddingClock>;
  preview?: boolean;
}) {
  const today = useWeddingClock(initial).date;
  const days = daysUntil(couple.date, today);
  const theme = styles[design.theme];
  const Heading = preview ? "h2" : "h1";
  return (
    <article className={"@container rounded-xl border p-2 text-center wrap-anywhere shadow-card " + theme}>
      <div className="rounded-lg border border-current/30 px-4 py-8 @lg:px-10 @lg:py-12">
        <Image
          src={design.theme === "Jasmine" ? wreath : design.theme === "Marigold" ? mandap : envelope}
          alt=""
          className="mx-auto mb-5 h-32 w-auto max-w-full object-contain contrast-125 mix-blend-multiply [mask-image:radial-gradient(ellipse_at_center,black_50%,transparent_74%)] @lg:h-48"
        />
        <p className="text-label-sm font-semibold tracking-[.28em] uppercase">You’re invited</p>
        <Heading className="my-4 font-display text-[clamp(2.75rem,11cqw,5.5rem)] leading-[1.04] text-balance">
          {couple.bride} <span className="italic opacity-70">&amp;</span> {couple.groom}
        </Heading>
        <p className="text-body-lg tracking-wide">
          {[couple.date && formatDate(couple.date, true), couple.city].filter(Boolean).join(" · ")}
        </p>
        {days !== null && days >= 0 && (
          <p className="mt-2 text-label-lg">
            {days === 0 ? "Today is the day" : days === 1 ? "One day to go" : days + " days to go"}
          </p>
        )}
        <p aria-hidden className="my-5 tracking-[.6em] opacity-70">
          ✧ ❖ ✧
        </p>
        {design.message && (
          <p className="mx-auto max-w-lg font-display text-2xl leading-snug whitespace-pre-line">
            {design.message}
          </p>
        )}
        {design.family && <p className="mt-4 whitespace-pre-line">{design.family}</p>}
        {!!events.length && (
          <section className="mx-auto mt-8 max-w-xl space-y-3">
            <h3 className="font-display text-headline-lg">Our celebrations</h3>
            {events.map((e) => {
              const map =
                e.mapsLink ||
                (e.address || e.venue
                  ? "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(e.address || e.venue + " " + couple.city)
                  : "");
              return (
                <div key={e.id} className="rounded-lg border border-current/15 bg-white/65 p-5">
                  <h4 className="font-display text-2xl">{e.name}</h4>
                  <p className="mt-1 font-medium">
                    {formatDate(e.date, true)}
                    {e.time && " · " + timeRange(e) + " IST"}
                  </p>
                  {e.venue && <p className="mt-3">{e.venue}</p>}
                  <p>{e.address}</p>
                  {e.dressCode && <p className="mt-2 italic">Dress code · {e.dressCode}</p>}
                  <div className="flex flex-wrap justify-center gap-x-5">
                    {map && (
                      <a
                        target="_blank"
                        rel="noreferrer"
                        className="focus-ring inline-flex min-h-control items-center underline underline-offset-4"
                        href={map}
                      >
                        Get directions ↗
                      </a>
                    )}
                    {e.streamUrl && (
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={e.streamUrl}
                        className="focus-ring inline-flex min-h-control items-center underline underline-offset-4"
                      >
                        {e.streamState === "Recording"
                          ? "Watch recording"
                          : e.streamState === "Live"
                            ? "Watch live"
                            : "Upcoming stream"}{" "}
                        ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}
        {preview ? <p className="mt-6 text-label-lg">RSVP with a personal link</p> : <Rsvp />}
      </div>
    </article>
  );
}
