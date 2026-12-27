"use client";
import Link from "next/link";
import { useRef } from "react";
import type { ScheduleItem } from "@/lib/wedding";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { useRequest } from "@/features/weddings/client";
import { Feedback, Icon, secondary } from "@/features/weddings/shared";

export function StatusDialog({
  event,
  restore = false,
  close,
  done,
}: {
  event: ScheduleItem;
  restore?: boolean;
  close: () => void;
  done: (message: string) => void;
}) {
  const { run, pending, error } = useRequest();
  const action = restore ? "Restore" : "Archive";
  return (
    <Dialog title={action + " this celebration?"} close={close} pending={pending}>
      <div className="flex items-start gap-3">
        <span className="rounded-md bg-champagne p-3">
          <Icon name={restore ? "restore" : "archive"} size={24} />
        </span>
        <p>
          <strong>{event.name}</strong>
          {restore
            ? " will return to your active wedding schedule."
            : " will be removed from your active wedding schedule. You can restore it later from Archived."}
        </p>
      </div>
      <Feedback error={error} />
      <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
        <Button variant="secondary" disabled={pending} onClick={close} className={secondary}>
          Cancel
        </Button>
        <Button
          disabled={pending}
          onClick={async () => {
            const result = await run(
              "events/" + event.id + "/status",
              { status: restore ? "active" : "archived" },
              "PATCH",
            );
            if (result)
              done(
                event.name +
                  (restore ? " has been restored to your active schedule." : " has been archived."),
              );
          }}
        >
          {pending ? "Saving…" : action + " celebration"}
        </Button>
      </div>
    </Dialog>
  );
}

export function EventMenu({
  event,
  archive,
  edit,
}: {
  event: ScheduleItem;
  archive: () => void;
  edit?: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const link =
    "focus-ring flex min-h-control w-full items-center gap-2 rounded-control px-3 text-label-lg hover:bg-warm-surface";
  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape") menu.current?.hidePopover();
      }}
    >
      <IconButton
        aria-label={"More actions for " + event.name}
        variant="ghost"
        popoverTarget={"actions-" + event.id}
      >
        <Icon name="more_vert" size={20} />
      </IconButton>
      <div
        ref={menu}
        id={"actions-" + event.id}
        popover="auto"
        className="fixed inset-auto m-0 w-52 rounded-md border border-outline bg-white p-1 text-on-surface shadow-lg"
        onBeforeToggle={(e) => {
          const el = e.currentTarget;
          const rect = el.previousElementSibling!.getBoundingClientRect();
          el.style.left = Math.max(8, rect.right - 208) + "px";
          el.style.top = (rect.bottom + 110 > window.innerHeight ? rect.top - 100 : rect.bottom) + "px";
        }}
      >
        {edit ? (
          <button
            className={link}
            onClick={() => {
              menu.current?.hidePopover();
              edit();
            }}
          >
            <Icon name="edit" />
            Edit celebration
          </button>
        ) : (
          <Link href={"/events/" + event.id + "?edit=1"} className={link}>
            <Icon name="edit" />
            Edit celebration
          </Link>
        )}
        <button
          className={link + " text-warning"}
          onClick={() => {
            menu.current?.hidePopover();
            archive();
          }}
        >
          <Icon name="archive" />
          Archive celebration
        </button>
      </div>
    </div>
  );
}
