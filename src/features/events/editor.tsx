"use client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { Feedback, inputClass, secondary } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import type { DashboardData } from "@/server/modules/dashboard/service";

export function EventEditor({
  event,
  weddingId,
  close,
}: {
  event?: DashboardData["events"][number];
  weddingId: string;
  close: () => void;
}) {
  const { error, pending, run } = useRequest();
  return (
    <Dialog title={event ? "Edit celebration" : "Add celebration"} close={close} pending={pending}>
      <form
        className="grid gap-4 text-label-lg"
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          const response = await run(
            event ? "events/" + event.id : "weddings/" + weddingId + "/events",
            { ...fields, date: fields.date || null, time: fields.time || null },
            event ? "PATCH" : "POST",
          );
          if (response?.id) location.assign("/events/" + response.id);
        }}
      >
        <label>
          Celebration name
          <input
            className={inputClass + " mt-1"}
            name="name"
            maxLength={80}
            required
            defaultValue={event?.name}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0">
            Date
            <input
              type="date"
              className={inputClass + " mt-1"}
              name="date"
              defaultValue={event?.date ?? ""}
            />
          </label>
          <label className="min-w-0">
            Time
            <input
              type="time"
              className={inputClass + " mt-1"}
              name="time"
              defaultValue={event?.time ?? ""}
            />
          </label>
        </div>
        <label>
          Venue
          <input name="venue" maxLength={180} className={inputClass + " mt-1"} defaultValue={event?.venue} />
        </label>
        <Feedback error={error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" className={secondary} onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : event ? "Save changes" : "Add celebration"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
