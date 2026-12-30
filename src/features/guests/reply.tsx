import { useState } from "react";
import { timeLabel } from "@/features/events/celebrations";
import { formatDate } from "@/lib/wedding";
import type { openLink } from "@/server/modules/guests/links";

export type Invitation = NonNullable<Awaited<ReturnType<typeof openLink>>>;
type Occasion = Invitation["events"][number];

export function schedule(event: Occasion) {
  return [
    event.date ? formatDate(event.date, true) : "Date to be announced",
    event.time && timeLabel(event.time) + " IST",
    event.venue,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ReplyFields({ event }: { event: Occasion }) {
  const [status, setStatus] = useState(event.status);
  const [count, setCount] = useState(String(event.attendeeCount || 1));
  const field = event.eventId;
  const step =
    "focus-ring grid size-11 cursor-pointer place-items-center rounded-full text-xl text-[#7c3032] hover:bg-[#f7e9df] disabled:cursor-default disabled:opacity-35";
  return (
    <fieldset className="min-w-0 rounded-2xl border border-[#e7d9c6] bg-[#fffefa] p-4 shadow-[0_3px_12px_#72361c06] sm:p-5">
      <legend className="sr-only">{event.name}</legend>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="font-display text-[1.7rem] leading-tight text-[#502125]">{event.name}</h3>
        <p className="text-[13px] text-[#786154]">{schedule(event)}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {(["accepted", "declined"] as const).map((choice) => (
          <label
            key={choice}
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#dfd3c5] px-1 text-center text-[13px] font-medium transition-colors hover:border-[#a26657] has-checked:border-[#8a453e] has-checked:bg-[#faf0e7] has-checked:text-[#762b2a] has-focus-visible:outline-2 sm:text-sm"
          >
            <input
              type="radio"
              name={field}
              value={choice}
              checked={choice === status}
              onChange={() => setStatus(choice)}
              className="size-4 shrink-0 accent-[#7a3030]"
            />
            {choice === "accepted" ? "Will attend" : "Can’t attend"}
          </label>
        ))}
      </div>
      {status === "accepted" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#ede1d4] pt-4">
          <div>
            <label htmlFor={field + "-count"} className="font-medium">
              How many people?
            </label>
            <p className="text-xs text-[#786154]">Include yourself</p>
          </div>
          <div className="flex items-center rounded-full border border-[#e0ccba]">
            <button
              type="button"
              className={step}
              aria-label="One fewer person"
              disabled={Number(count) <= 1}
              onClick={() => setCount(String(Number(count) - 1))}
            >
              −
            </button>
            <input
              id={field + "-count"}
              className="focus-ring w-14 rounded text-center text-lg font-medium tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              name={field + "-count"}
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={count}
              onChange={(e) => setCount(e.target.value)}
              onFocus={(e) => e.target.select()}
            />
            <button
              type="button"
              className={step}
              aria-label="One more person"
              onClick={() => setCount(String(Number(count) + 1))}
            >
              +
            </button>
          </div>
        </div>
      )}
      {status !== "pending" && (
        <details className="mt-3 text-[13px] text-[#783c35]">
          <summary className="cursor-pointer py-1 font-medium underline-offset-4 hover:underline">
            Leave a note for the couple
          </summary>
          <textarea
            name={field + "-message"}
            aria-label="Guest message"
            maxLength={500}
            rows={2}
            className="focus-ring mt-2 w-full rounded-lg border border-[#dfd3c5] p-3 text-base text-[#452d29]"
            placeholder={
              event.status === "pending"
                ? "Write a little something…"
                : "Leave blank to keep your earlier message"
            }
          />
        </details>
      )}
    </fieldset>
  );
}
