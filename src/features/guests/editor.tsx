import { EventIcon } from "@/features/events/celebrations";
import { useState } from "react";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { Feedback } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { useEditorNavigation } from "@/features/events/use-editor-navigation";
import { phoneWarning } from "@/lib/whatsapp";
import { sides, canManageGuests, type Guest } from "@/lib/guests";
import type { ScheduleItem } from "@/lib/wedding";
import type { Shell } from "./summary";

type Props = {
  wedding: Shell["wedding"];
  guest?: Guest;
  events: ScheduleItem[];
  selected?: ScheduleItem;
  close: (message?: string) => void;
};

export function GuestEditor({ wedding, guest, events, selected, close }: Props) {
  const manage = canManageGuests(wedding.role);
  const { run, saveOnce, pending, error, setError } = useRequest();
  const [phone, setPhone] = useState(guest?.phone ?? "");
  const [dirty, setDirty] = useState(false);
  const [remove, setRemove] = useState(false);
  const [discard, setDiscard] = useState<number | null>(null);
  const assigned = guest?.attendance.map((a) => a.eventId) ?? [];
  const allowNavigation = useEditorNavigation(
    () => dirty,
    (delta) => {
      if (!pending) setDiscard(delta);
    },
  );
  function dismiss() {
    if (discard !== null) setDiscard(null);
    else if (remove) setRemove(false);
    else if (dirty) setDiscard(0);
    else close();
  }
  async function submit(form: HTMLFormElement) {
    if (pending || !manage || remove || discard !== null) return;
    const data = new FormData(form);
    const eventIds = data.getAll("event").map(String);
    data.delete("event");
    const fields = Object.fromEntries(data);
    const removed = assigned.filter((id) => !eventIds.includes(id));
    if (
      removed.length &&
      !window.confirm("Removing a celebration also deletes this guest’s reply for it. Continue?")
    )
      return;
    const result = guest
      ? await run(
          "guests/" + guest.id,
          {
            ...fields,
            version: guest.version,
            add: eventIds.filter((id) => !assigned.includes(id)),
            remove: removed,
          },
          "PATCH",
        )
      : await saveOnce("weddings/" + wedding.id + "/guests", { ...fields, eventIds });
    if (result) {
      allowNavigation();
      close(result.message);
    }
  }
  return (
    <Dialog
      wide
      title={!manage ? "Guest details" : guest ? "Edit guest" : "Add guest"}
      pending={pending}
      close={dismiss}
      description="Guests choose how many people will attend each celebration."
    >
      <form
        className={remove || discard !== null ? "hidden" : "flex min-h-0 flex-1 flex-col"}
        onChange={() => {
          setDirty(true);
          setError("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5 [@media(max-height:31rem)]:overflow-visible">
          <fieldset disabled={pending || !manage} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input
                label="Guest or family name"
                name="name"
                placeholder="Mokshith"
                description="Invitations automatically add “and family” to individual names."
                required
                maxLength={120}
                defaultValue={guest?.name}
              />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 font-display text-[23px]">Celebrations</legend>
              {!events.length && (
                <p className="text-on-surface-muted">
                  You can assign celebrations when the schedule is active.
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                {events.map((e) => (
                  <label
                    key={e.id}
                    className="flex min-h-control cursor-pointer items-center gap-3 rounded-md border border-outline p-2.5 has-checked:border-primary has-checked:bg-sage-tint/40"
                  >
                    <EventIcon name={e.name} />
                    <span className="flex-1 text-label-lg">{e.name}</span>
                    <input
                      className="size-4 shrink-0 accent-primary"
                      name="event"
                      type="checkbox"
                      value={e.id}
                      defaultChecked={guest ? assigned.includes(e.id) : selected?.id === e.id}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <h3 className="mt-2 border-t border-outline pt-4 font-display text-[23px] sm:col-span-2">
              Guest details
            </h3>
            <Input
              label="Phone"
              type="tel"
              name="phone"
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              description={phoneWarning(phone)}
            />
            <Input label="Email" type="email" name="email" maxLength={254} defaultValue={guest?.email} />
            <Select label="Side" name="side" defaultValue={guest?.side ?? "both"}>
              {Object.entries(sides).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </Select>
            <Input
              label="Group"
              name="group"
              placeholder="Family, friends, colleagues…"
              maxLength={80}
              defaultValue={guest?.group}
            />
            <div className="sm:col-span-2">
              <Input
                label="Relationship"
                name="relationship"
                maxLength={80}
                defaultValue={guest?.relationship}
              />
            </div>
            <div className="sm:col-span-2">
              <Textarea
                label="Private notes"
                name="notes"
                maxLength={1000}
                rows={2}
                defaultValue={guest?.notes}
              />
            </div>
            {guest?.linkExpires && manage && (
              <p className="text-body-sm text-on-surface-muted sm:col-span-2">
                Changing the name, contact details or celebrations disables the current RSVP link.
              </p>
            )}
          </fieldset>
        </div>
        <Feedback error={error} />
        <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-outline pt-3">
          {guest && manage && (
            <Button
              disabled={pending}
              className="mr-auto !px-2 !text-error"
              variant="ghost"
              onClick={() => {
                setError("");
                setRemove(true);
              }}
            >
              Remove
            </Button>
          )}
          <Button disabled={pending} variant="secondary" className="max-sm:!px-3" onClick={dismiss}>
            {manage ? "Cancel" : "Done"}
          </Button>
          {manage && (
            <Button type="submit" disabled={pending} className="max-sm:!px-3">
              {pending ? "Saving…" : guest ? "Save changes" : "Save guest"}
            </Button>
          )}
        </div>
      </form>
      {discard !== null ? (
        <div>
          <p className="text-title-md">Discard unsaved changes?</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={dismiss}>Keep editing</Button>
            <Button
              variant="destructive"
              onClick={() => {
                allowNavigation();
                if (discard) history.go(discard);
                else close();
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      ) : (
        remove &&
        guest && (
          <div>
            <p>
              Remove {guest.name} and all their replies, including archived celebrations? Their RSVP link will
              stop working. This can’t be undone.
            </p>
            <Feedback error={error} />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" disabled={pending} onClick={dismiss}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={async () => {
                  const result = await run("guests/" + guest.id + "?version=" + guest.version, {}, "DELETE");
                  if (result) {
                    allowNavigation();
                    close(result.message);
                  }
                }}
              >
                Remove guest
              </Button>
            </div>
          </div>
        )
      )}
    </Dialog>
  );
}
