"use client";
import { Activity, useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { Feedback, Icon, inputClass, secondary } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { eventSchema, type Celebration, type EventValues } from "@/lib/wedding";
import { useEditorNavigation } from "./use-editor-navigation";
import { ChangeReview, fields, labels } from "./change-review";
import { styleFor } from "./celebrations";

type Field = keyof EventValues;
function changes(values: Partial<EventValues>, original: Celebration): Partial<EventValues> {
  return Object.fromEntries(
    fields
      .filter((key) => values[key] !== undefined && values[key] !== original[key])
      .map((key) => [key, values[key]]),
  );
}

type Props = {
  weddingId: string;
  event?: Celebration;
  suggestion?: string;
  focus?: Field;
  close: (message?: string) => void;
  archive?: () => void;
};
export function EventEditor({ weddingId, event: latest, suggestion, focus, close, archive }: Props) {
  const router = useRouter();
  // A background refresh must never advance a draft's version behind the editor's back.
  const [event, setEvent] = useState(latest);
  const [initial, setInitial] = useState(latest);
  const submitted = useRef<Partial<EventValues>>({});
  const [conflict, setConflict] = useState<Partial<EventValues> | null>(null);
  const { run, pending, error, setError } = useRequest((problem) => {
    if (problem.code === "DUPLICATE")
      return "A celebration with this name already exists. Check Archived or choose another name.";
    if (problem.code === "EVENT_CHANGED") {
      setConflict(submitted.current);
      router.refresh();
    }
  });
  const form = useRef<HTMLFormElement>(null);
  const [confirm, setConfirm] = useState<"close" | "archive" | number | null>(null);
  const [invalid, setInvalid] = useState<Field>();
  const [name, setName] = useState(event?.name ?? suggestion ?? "");

  useEffect(() => {
    if (focus) form.current?.querySelector<HTMLElement>('[name="' + focus + '"]')?.focus();
  }, [focus]);

  function dirty() {
    // Disabled fields are absent from FormData while saving or confirming.
    return Array.from(
      form.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("[name]") ??
        [],
    ).some(
      (el) =>
        el.validity.badInput ||
        el.value !== (event?.[el.name as Field] ?? (el.name === "streamState" ? "Upcoming" : "")),
    );
  }
  const allowNavigation = useEditorNavigation(dirty, (delta) => {
    if (!pending) setConfirm(delta);
  });

  function discard() {
    if (typeof confirm === "number") {
      allowNavigation();
      history.go(confirm);
    } else if (confirm === "archive") archive?.();
    else close();
  }

  function dismiss(action: "close" | "archive") {
    if (dirty()) setConfirm(action);
    else if (action === "archive") archive?.();
    else close();
  }

  const updated = conflict && latest && event && latest.version !== event.version ? latest : null;
  const scheduleError = invalid === "date" || invalid === "time" || invalid === "endTime";
  function field(key: Field, limit: number, type = "text") {
    const props = {
      name: key,
      maxLength: limit,
      className: inputClass + " mt-1 bg-surface",
      defaultValue: initial?.[key] ?? "",
      "aria-invalid": invalid === key,
      "aria-describedby": scheduleError && invalid === key ? "schedule-error" : undefined,
    };
    return (
      <label className="block min-w-0 text-label-lg">
        {labels[key]}
        {type === "textarea" ? <textarea {...props} rows={3} /> : <input {...props} type={type} />}
      </label>
    );
  }
  return (
    <Dialog
      wide
      title={event ? "Edit celebration" : "Add celebration"}
      description="Only the celebration name is required."
      close={() => (confirm ? setConfirm(null) : dismiss("close"))}
      pending={pending}
    >
      <form
        ref={form}
        className="flex min-h-0 flex-1 flex-col"
        noValidate
        onChange={() => {
          if (error && !conflict) setError("");
          if (invalid) setInvalid(undefined);
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (confirm || pending || conflict) return;
          // Native date/time controls serialize both incomplete and empty inputs as "".
          for (const key of ["date", "time", "endTime"] as const) {
            const input = e.currentTarget.elements.namedItem(key);
            if (input instanceof HTMLInputElement && input.validity.badInput) {
              setInvalid(key);
              setError("Complete the " + labels[key].toLowerCase() + " or clear it entirely.");
              input.focus();
              return;
            }
          }
          const values = Object.fromEntries(new FormData(e.currentTarget));
          const result = eventSchema.safeParse({
            ...values,
            date: values.date || null,
            time: values.time || null,
            endTime: values.endTime || null,
          });
          if (!result.success) {
            const issue = result.error.issues[0];
            setError(issue.message);
            setInvalid(issue.path[0] as Field);
            const target = form.current?.querySelector<HTMLElement>(
              '[name="' + issue.path[0].toString() + '"]',
            );
            const section = target?.closest("details");
            if (section) section.open = true;
            target?.focus();
            return;
          }
          setInvalid(undefined);
          const patch = event ? changes(result.data, event) : null;
          if (patch && !Object.keys(patch).length) {
            close();
            return;
          }
          if (patch) submitted.current = patch;
          const response = await run(
            event ? "events/" + event.id : "weddings/" + weddingId + "/events",
            event ? { version: event.version, ...patch } : result.data,
            event ? "PATCH" : "POST",
          );
          if (!response?.id) return;
          allowNavigation();
          if (event) close(response.message);
          else location.assign("/events/" + response.id + "?added=1");
        }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5 [@media(max-height:31rem)]:overflow-visible">
          {updated && event && conflict && (
            <Activity mode={confirm ? "hidden" : "visible"}>
              <ChangeReview
                key={updated.version}
                original={event}
                latest={updated}
                edits={conflict}
                review={(combined) => {
                  setEvent(updated);
                  setInitial(combined);
                  setName(combined.name);
                  setConflict(null);
                  setError("");
                }}
              />
            </Activity>
          )}
          <fieldset
            key={event?.version}
            disabled={pending || !!confirm || !!conflict}
            className="min-w-0 space-y-5"
          >
            <div>
              <label className="block text-label-lg">
                Celebration name{" "}
                <span aria-hidden="true" className="text-error">
                  *
                </span>
                <input
                  className={inputClass + " mt-1"}
                  name="name"
                  required
                  aria-invalid={invalid === "name"}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sangeet"
                />
              </label>
              {!event && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {["Roka", "Engagement", "Mehndi", "Baraat"].map((n) => (
                    <button
                      type="button"
                      key={n}
                      className="focus-ring inline-flex min-h-control items-center gap-1 rounded-full border border-outline px-3 text-label-md hover:bg-sage-tint"
                      onClick={() => {
                        setName(n);
                        setError("");
                        setInvalid(undefined);
                      }}
                    >
                      <Icon name={styleFor(n).icon} size={16} />
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <section className="grid gap-3 border-t border-outline pt-4">
              <h3 className="text-title-md">
                Date &amp; time <span className="text-body-sm text-on-surface-muted">(IST)</span>
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="col-span-2 sm:col-span-1">{field("date", 10, "date")}</div>
                {field("time", 5, "time")}
                {field("endTime", 5, "time")}
              </div>
              {scheduleError && (
                <p id="schedule-error" role="alert" className="text-body-sm text-error">
                  {error}
                </p>
              )}
            </section>
            <section className="grid gap-3 border-t border-outline pt-4">
              <h3 className="text-title-md">Venue</h3>
              {field("venue", 180)}
              {field("address", 400)}
              {field("mapsLink", 1500, "url")}
            </section>
            <details open={!!event} className="border-t border-outline pt-3">
              <summary className="focus-ring min-h-control cursor-pointer py-2 text-title-md">
                Additional details
              </summary>
              <div className="grid gap-3">
                {field("description", 1000, "textarea")}
                {field("dressCode", 180)}
                {field("notes", 1000, "textarea")}
                {field("streamUrl", 500, "url")}
                <label className="text-label-lg">
                  Stream status
                  <select
                    name="streamState"
                    defaultValue={initial?.streamState ?? "Upcoming"}
                    className={inputClass + " mt-1"}
                  >
                    <option>Upcoming</option>
                    <option>Live</option>
                    <option>Recording</option>
                  </select>
                </label>
                <p className="text-body-sm text-on-surface-muted">
                  Guests can watch when the Admin shares this celebration and enables video links.
                </p>
              </div>
            </details>
          </fieldset>
        </div>
        <div className="shrink-0 border-t border-outline pt-3">
          {confirm ? (
            <div className="rounded-md bg-warning-container p-3" role="alert">
              <p className="mb-2">You have unsaved changes. Discard them?</p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button autoFocus variant="secondary" onClick={() => setConfirm(null)}>
                  Keep editing
                </Button>
                <Button variant="destructive" onClick={discard}>
                  Discard
                </Button>
              </div>
            </div>
          ) : (
            <>
              {!updated && !scheduleError && <Feedback error={error} />}
              <div className="flex flex-wrap items-center justify-end gap-2">
                {archive && !conflict && (
                  <Button
                    className="mr-auto !px-1 text-warning max-sm:w-full"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => dismiss("archive")}
                  >
                    <Icon name="archive" />
                    Archive celebration
                  </Button>
                )}
                <Button
                  disabled={pending}
                  className={secondary}
                  variant="secondary"
                  onClick={() => dismiss("close")}
                >
                  Cancel
                </Button>
                {conflict && !updated ? (
                  <Button onClick={() => router.refresh()}>Load latest details</Button>
                ) : (
                  <Button type="submit" disabled={pending || !!conflict}>
                    {pending ? "Saving…" : event ? "Save changes" : "Add celebration"}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </form>
    </Dialog>
  );
}
