"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/features/weddings/shared";
import type { Celebration, EventValues } from "@/lib/wedding";

type Field = keyof EventValues;
export const labels: Record<Field, string> = {
  name: "Celebration name",
  date: "Date",
  time: "Start time",
  endTime: "End time",
  venue: "Venue name",
  address: "Venue address",
  mapsLink: "Google Maps link",
  description: "Description",
  dressCode: "Dress code",
  streamUrl: "YouTube link",
  streamState: "Stream status",
  notes: "Private planning notes",
};
export const fields = Object.keys(labels) as Field[];

type Props = {
  original: Celebration;
  latest: Celebration;
  edits: Partial<EventValues>;
  review: (combined: Celebration) => void;
};

export function ChangeReview({ original, latest, edits, review }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [choices, choose] = useState<Partial<Record<Field, string>>>({});
  const changed = fields.filter((key) => latest[key] !== original[key]);
  const overlaps = changed.filter((key) => edits[key] !== undefined && edits[key] !== latest[key]);
  useEffect(() => {
    panel.current?.focus();
  }, []);

  function combine() {
    const keep = { ...edits };
    for (const key of overlaps) {
      if (choices[key] === "saved") delete keep[key];
    }
    review({ ...latest, ...keep });
  }

  return (
    <div
      role="alert"
      ref={panel}
      tabIndex={-1}
      className="mb-4 space-y-3 rounded-md bg-warning-container p-3"
    >
      <p>This celebration changed. Your draft is still here.</p>
      {changed.map((key) => (
        <div key={key} className="space-y-1">
          <strong>{labels[key]}</strong>
          <p className="whitespace-pre-wrap">Saved · {latest[key] || "(empty)"}</p>
          {overlaps.includes(key) && (
            <>
              <p className="whitespace-pre-wrap">Yours · {edits[key] || "(empty)"}</p>
              <select
                aria-label={"Choose " + labels[key].toLowerCase()}
                className={inputClass}
                value={choices[key] ?? ""}
                onChange={(e) => choose({ ...choices, [key]: e.target.value })}
              >
                <option value="">Choose which value to keep</option>
                <option value="saved">Use saved value</option>
                <option value="mine">Keep my edit</option>
              </select>
            </>
          )}
        </div>
      ))}
      <p>Review the combined draft before saving. Changes to separate fields will be kept together.</p>
      <Button variant="secondary" disabled={overlaps.some((key) => !choices[key])} onClick={combine}>
        Review combined changes
      </Button>
    </div>
  );
}
