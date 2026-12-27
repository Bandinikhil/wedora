"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  bySchedule,
  canManageCelebrations,
  defaults,
  normalizeName,
  formatDate,
  isCompleted,
  type Profile,
  type ScheduleItem,
  type weddingClock,
} from "@/lib/wedding";
import type { DashboardData } from "@/server/modules/dashboard/service";
import { heading, Icon, panel, secondary } from "@/features/weddings/shared";
import wreath from "@/features/weddings/assets/wreath.webp";
import { Workspace, useWeddingClock } from "@/features/workspace/workspace";
import { EventIcon, styleFor, timeLabel, weekday } from "./celebrations";
import { EventEditor } from "./editor";
import { EventMenu, StatusDialog } from "./actions";

type Props = {
  profile: Profile;
  wedding: DashboardData["wedding"];
  events: ScheduleItem[];
  archived: ScheduleItem[];
  initial: ReturnType<typeof weddingClock>;
};
type Action = (event: ScheduleItem) => void;
function Row({ event: e, grid, archive }: { event: ScheduleItem; grid: boolean; archive?: Action }) {
  const pending =
    !e.date && !e.venue
      ? "Details pending"
      : !e.date
        ? "Date pending"
        : !e.venue
          ? "Venue pending"
          : !e.time
            ? "Time pending"
            : "";
  return (
    <article
      className={
        panel +
        " relative flex items-center gap-2 p-4 hover:border-primary sm:p-5 " +
        (grid ? "items-start sm:flex-col sm:gap-4" : "")
      }
    >
      <EventIcon name={e.name} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-title-md">
            <Link className="focus-ring after:absolute after:inset-0" href={"/events/" + e.id}>
              {e.name}
            </Link>
          </h3>
          {pending && (
            <span className="rounded-full bg-warning-container px-2 py-0.5 text-label-md text-warning">
              {pending}
            </span>
          )}
        </div>
        <p className="mt-1 text-body-sm text-on-surface-muted">
          {grid && formatDate(e.date) + " · "}
          {e.date && timeLabel(e.time) + " · "}
          {e.venue || "Venue yet to be decided"}
        </p>
      </div>
      <span
        className={
          "hidden items-center gap-1 text-label-lg text-primary sm:flex " +
          (grid ? "w-full justify-between border-t border-outline pt-3" : "")
        }
      >
        Open celebration <Icon name="arrow_forward" size={16} />
      </span>
      {archive ? (
        <div className={grid ? "sm:absolute sm:top-3 sm:right-3" : ""}>
          <EventMenu event={e} archive={() => archive(e)} />
        </div>
      ) : (
        <span className="sm:hidden">
          <Icon name="chevron_right" />
        </span>
      )}
    </article>
  );
}

function Schedule({ events, grid, archive }: { events: ScheduleItem[]; grid: boolean; archive?: Action }) {
  const row = (event: ScheduleItem) => <Row key={event.id} event={event} grid={grid} archive={archive} />;
  if (grid) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{events.map(row)}</div>;
  const groups = new Map<string | null, ScheduleItem[]>();
  for (const event of events) {
    if (!groups.has(event.date)) groups.set(event.date, []);
    groups.get(event.date)!.push(event);
  }
  return (
    <div className="ml-1 space-y-7 border-l border-outline pl-4 sm:pl-7">
      {Array.from(groups, ([date, rows]) => (
        <section key={date ?? "undecided"} className="relative grid gap-3">
          <span className="absolute top-2 -left-[23px] size-3 rounded-full bg-primary ring-4 ring-sage-tint sm:-left-[35px]" />
          <h2 className="font-display text-headline-md sm:text-headline-lg">
            {formatDate(date, true)}
            {date && (
              <span className="ml-2 font-sans text-body-sm text-on-surface-muted">· {weekday(date)}</span>
            )}
          </h2>
          {rows.map(row)}
        </section>
      ))}
    </div>
  );
}
function Empty({
  add,
  archived,
  showArchived,
}: {
  add?: (name: string) => void;
  archived: ScheduleItem[];
  showArchived: () => void;
}) {
  const suggestions = [...defaults, "Satyanarayana Pooja"].filter(
    (name) => !archived.some((e) => normalizeName(e.name) === normalizeName(name)),
  );
  return (
    <section className={panel + " flex flex-col items-center gap-5 p-6 text-center sm:py-14"}>
      <Image src={wreath} alt="" className="size-28 rounded-full object-cover" />
      <h1 className={heading}>Let’s plan your celebrations</h1>
      <p className="max-w-md text-on-surface-muted">
        {add
          ? "Add your ceremonies to organize dates, venues and family plans in one shared space."
          : "Your family’s celebrations will appear here when the Admin or a Manager adds them."}
      </p>
      {add && (
        <>
          <Button onClick={() => add("")}>
            <Icon name="add" />
            Add your first celebration
          </Button>
          {!!suggestions.length && (
            <>
              <h2 className="mt-3 text-title-md">Suggested celebrations</h2>
              <div className="flex max-w-xl flex-wrap justify-center gap-2">
                {suggestions.map((name) => (
                  <Button key={name} variant="secondary" className={secondary} onClick={() => add(name)}>
                    <Icon name={styleFor(name).icon} />
                    {name}
                  </Button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {!!archived.length && (
        <Button variant="ghost" onClick={showArchived}>
          <Icon name="archive" />
          View archived celebrations ({archived.length})
        </Button>
      )}
    </section>
  );
}

export function EventList({ profile, wedding, events, archived, initial }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [adding, add] = useState<string | null>(null);
  const [action, setAction] = useState<{ event: ScheduleItem; restore: boolean } | null>(null);
  const [message, setMessage] = useState(params.has("archived") ? "Celebration archived." : "");
  const now = useWeddingClock(initial);
  const canManage = canManageCelebrations(wedding.role);
  const sorted = [...events].sort(bySchedule);
  const lists = {
    All: sorted,
    Upcoming: sorted.filter((e) => e.date && !isCompleted(e, now)),
    Completed: sorted.filter((e) => isCompleted(e, now)),
    Archived: archived,
  };
  const tabs = Object.keys(lists) as Array<keyof typeof lists>;
  const filter = tabs.find((t) => t.toLowerCase() === params.get("filter")) ?? "All";
  const grid = params.get("view") === "grid";
  function select(tab: typeof filter, useGrid = grid) {
    const search = new URLSearchParams();
    if (tab !== "All") search.set("filter", tab.toLowerCase());
    if (useGrid) search.set("view", "grid");
    window.history.replaceState(null, "", "/events" + (search.size ? "?" + search : ""));
    setMessage("");
  }
  const inArchive = filter === "Archived";
  return (
    <Workspace
      profile={profile}
      wedding={wedding}
      today={now.date}
      page="Celebrations"
      actions={
        canManage && (
          <Button className="max-sm:!px-3" aria-label="Add celebration" onClick={() => add("")}>
            <Icon name="add" />
            Add<span className="max-sm:hidden">celebration</span>
          </Button>
        )
      }
    >
      {message && (
        <p role="status" className="rounded-md bg-sage-tint p-3">
          <Icon name="check_circle" /> {message}
        </p>
      )}
      {!events.length && filter === "All" ? (
        <Empty add={canManage ? add : undefined} archived={archived} showArchived={() => select("Archived")} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className={heading}>{inArchive ? "Archived celebrations" : "Celebrations"}</h1>
              <p className="mt-1 text-on-surface-muted">
                {inArchive
                  ? "These celebrations are hidden from your active schedule."
                  : "Plan every special moment of your wedding."}
              </p>
            </div>
            {!inArchive && (
              <div className="flex flex-wrap gap-2 text-label-md sm:text-label-lg">
                <span className="rounded-full border border-outline bg-surface px-3 py-1.5">
                  {events.length} total
                </span>
                <span className="rounded-full bg-sage-tint px-3 py-1.5">
                  {events.filter((e) => e.date).length} scheduled
                </span>
                <span className="rounded-full bg-champagne px-3 py-1.5">
                  {events.filter((e) => !e.date || !e.venue || !e.time).length} missing details
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap-reverse items-center justify-between gap-3 border-b border-outline">
            <div className="flex w-full flex-wrap justify-between sm:w-auto sm:gap-3">
              {tabs.map((t) => (
                <button
                  key={t}
                  className="focus-ring min-h-control min-w-11 cursor-pointer border-b-2 border-transparent text-label-md text-on-surface-muted aria-pressed:border-primary aria-pressed:text-primary sm:px-3 sm:text-label-lg"
                  aria-pressed={filter === t}
                  onClick={() => select(t)}
                >
                  {t}
                  <span className="hidden sm:inline"> ({lists[t].length})</span>
                </button>
              ))}
            </div>
            {!inArchive && (
              <div className="mb-2 flex rounded-md border border-outline bg-surface p-1 max-sm:w-full">
                {["Timeline", "Grid"].map((mode, i) => (
                  <button
                    className="focus-ring flex min-h-control flex-1 cursor-pointer items-center justify-center gap-2 rounded-control px-4 text-label-lg whitespace-nowrap aria-pressed:bg-sage-tint"
                    key={mode}
                    aria-pressed={grid === !!i}
                    onClick={() => select(filter, !!i)}
                  >
                    <Icon name={i ? "grid_view" : "timeline"} />
                    {mode}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!lists[filter].length ? (
            <div className={panel + " p-8 text-center"}>
              No {filter.toLowerCase()} celebrations.
              <div>
                <Button variant="ghost" onClick={() => select("All")}>
                  View all celebrations
                </Button>
              </div>
            </div>
          ) : inArchive ? (
            archived.map((e) => (
              <article
                key={e.id}
                className={panel + " flex flex-wrap items-center gap-4 p-5 text-on-surface-muted"}
              >
                <EventIcon name={e.name} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-title-md">
                    {e.name}{" "}
                    <span className="rounded-full bg-warm-surface px-2 py-1 text-label-md">Archived</span>
                  </h2>
                  <p className="mt-2">
                    Original date: {formatDate(e.date, true)} · {e.venue || "Venue undecided"}
                  </p>
                </div>
                {canManage && (
                  <Button
                    className={secondary + " max-sm:w-full"}
                    variant="secondary"
                    onClick={() => setAction({ event: e, restore: true })}
                  >
                    <Icon name="restore" />
                    Restore celebration
                  </Button>
                )}
              </article>
            ))
          ) : (
            <Schedule
              events={lists[filter]}
              grid={grid}
              archive={canManage ? (event) => setAction({ event, restore: false }) : undefined}
            />
          )}
        </>
      )}
      {canManage && adding !== null && (
        <EventEditor weddingId={wedding.id} suggestion={adding} close={() => add(null)} />
      )}
      {canManage && action && (
        <StatusDialog
          {...action}
          close={() => setAction(null)}
          done={(msg) => {
            setAction(null);
            setMessage(msg);
            router.refresh();
          }}
        />
      )}
    </Workspace>
  );
}
