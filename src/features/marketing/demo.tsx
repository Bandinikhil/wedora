"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/features/brand/logo";
import { EventIcon } from "@/features/events/celebrations";
import { GuestView } from "@/features/experience/view";
import { heading, panel } from "@/features/weddings/shared";
import { Stats } from "@/features/planning/summary";
import { formatDate, type weddingClock } from "@/lib/wedding";
import { money } from "@/lib/planning";
import type { GuestEvent } from "@/lib/experience";
import couple from "./assets/nikhil-priya.webp";

const events = [
  [
    "Haldi",
    "12",
    "09:00",
    "Mango Courtyard",
    "Rang Decor",
    "Flowers",
    "30000",
    "Confirm flower delivery",
    "Marigold baskets",
  ],
  [
    "Mehndi",
    "12",
    "16:00",
    "The Verandah",
    "Noor Henna",
    "Mehndi",
    "25000",
    "Share the seating plan",
    "Henna cones",
  ],
  [
    "Sangeet",
    "13",
    "19:00",
    "Lotus Pavilion",
    "Sur Studios",
    "Music",
    "115000",
    "Send the dance lineup",
    "Dance props",
  ],
  [
    "Wedding",
    "14",
    "10:30",
    "Palace Gardens",
    "Ananda Events",
    "Venue",
    "450000",
    "Confirm mandap timings",
    "Puja supplies",
  ],
  [
    "Reception",
    "15",
    "18:00",
    "The Grand Hall",
    "Saffron Kitchen",
    "Catering",
    "300000",
    "Confirm dinner count",
    "Thank-you gifts",
  ],
].map(
  ([name, day, time, venue, vendor, category, amount, task, item], i) =>
    ({
      id: String(i),
      name,
      date: "2027-02-" + day,
      time,
      endTime: null,
      venue,
      vendor,
      category,
      amount: Number(amount) * 100,
      task,
      item,
      address: "Jaipur",
      mapsLink: "",
      dressCode: "",
      streamState: "",
      streamUrl: "",
    }) satisfies GuestEvent & {
      vendor: string;
      category: string;
      amount: number;
      task: string;
      item: string;
    },
);
const guests = ["The Shah family", "Anita & Raj", "Meera Iyer", "Kavya Rao", "Vikram Sen"];
const tabs = [
  "Overview",
  "Celebrations",
  "Guests & RSVP",
  "Tasks",
  "Shopping",
  "Budget & Expenses",
  "Vendors",
  "Documents",
  "Invitations",
];
const pair = { bride: "Priya", groom: "Nikhil", date: "2027-02-14", city: "Jaipur" };
export function Demo({ initial }: { initial: ReturnType<typeof weddingClock> }) {
  const [tab, show] = useState(tabs[0]);
  const [event, select] = useState("");
  const [done, setDone] = useState(["0", "2"]);
  const [bought, setBought] = useState(["1", "3"]);
  const [accepted, reply] = useState([true, true, false, true, false]);
  const selected = events.filter((e) => !event || event === e.id);
  const overview = tab === "Overview";
  const shopping = tab === "Shopping";
  const checked = shopping ? bought : done;
  const invitation = tab === "Invitations";
  const total = selected.reduce((n, e) => n + e.amount, 0);
  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/">
          <Logo />
        </Link>
        <ButtonLink href="/sign-in?mode=signup">Create your wedding</ButtonLink>
      </header>
      <section className={panel + " flex flex-wrap items-center gap-5 p-5"}>
        <Image alt="" src={couple} className="size-24 rounded-lg object-cover" />
        <div>
          <p className="text-label-lg text-primary">Interactive demo · Changes reset on reload</p>
          <h1 className={heading}>Nikhil’s Marriage</h1>
          <p>Priya &amp; Nikhil · Jaipur · 14 February 2027</p>
        </div>
      </section>
      <nav className="flex flex-wrap gap-1" aria-label="Demo workspace">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              show(t);
              select("");
            }}
            className="focus-ring min-h-control cursor-pointer rounded-control px-3 text-label-lg hover:bg-warm-surface aria-pressed:bg-primary aria-pressed:text-white"
          >
            {t}
          </button>
        ))}
      </nav>
      {invitation ? (
        <GuestView
          preview
          couple={pair}
          events={events}
          design={{
            theme: "Marigold",
            family: "With love, the Rao and Shah families",
            message: "Meet us in Jaipur for four days of music, dancing and new beginnings.",
          }}
          initial={initial}
        />
      ) : (
        <>
          {overview && (
            <Stats
              items={[
                ["Households attending", accepted.filter(Boolean).length + " of 5"],
                ["Tasks complete", done.length + " of 5"],
                ["Items bought", bought.length + " of 5"],
                ["Committed", money(total)],
              ]}
            />
          )}
          <section className={panel + " divide-y divide-outline px-5"}>
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <h2 className="font-display text-headline-lg">{overview ? "Celebrations" : tab}</h2>
              {!overview && (
                <select
                  className="focus-ring min-h-control rounded-control border border-outline px-3"
                  aria-label="Celebration"
                  value={event}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">All celebrations</option>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {tab === "Budget & Expenses" && (
              <p className="py-4 text-primary">
                {money(total)} committed · {money(150000000)} wedding budget
              </p>
            )}
            {selected.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-4 py-5">
                <EventIcon name={e.name} />
                <div className="min-w-36 flex-1">
                  <h3 className="text-title-md">{e.name}</h3>
                  <p className="text-on-surface-muted">
                    {formatDate(e.date)} · {e.venue}
                  </p>
                </div>
                {overview || tab === "Celebrations" ? (
                  <button
                    className="focus-ring min-h-control cursor-pointer text-primary underline"
                    onClick={() => {
                      select(e.id);
                      show("Tasks");
                    }}
                  >
                    View tasks →
                  </button>
                ) : tab === "Guests & RSVP" ? (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={accepted[Number(e.id)]}
                      onChange={() => reply(accepted.map((v, i) => (i === Number(e.id) ? !v : v)))}
                    />
                    {guests[Number(e.id)]} · {accepted[Number(e.id)] ? "Attending" : "Pending"}
                  </label>
                ) : shopping || tab === "Tasks" ? (
                  <label className="flex min-h-control cursor-pointer items-center gap-3">
                    <input
                      className="size-5 accent-primary"
                      type="checkbox"
                      checked={checked.includes(e.id)}
                      onChange={(ev) =>
                        (shopping ? setBought : setDone)(
                          ev.target.checked ? [...checked, e.id] : checked.filter((id) => id !== e.id),
                        )
                      }
                    />
                    {shopping ? e.item : e.task}
                  </label>
                ) : tab === "Documents" ? (
                  <p>{e.vendor} · Booking receipt.pdf</p>
                ) : (
                  <button
                    className="focus-ring min-h-control cursor-pointer text-primary underline"
                    onClick={() => {
                      select(e.id);
                      show(tab === "Vendors" ? "Budget & Expenses" : "Vendors");
                    }}
                  >
                    {e.vendor} · {e.category} · {tab === "Vendors" ? "Booked" : money(e.amount)} →
                  </button>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
