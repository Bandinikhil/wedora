import type { DashboardData } from "@/server/modules/dashboard/service";
import type { PageKind, Row, OfKind, Kind } from "@/lib/planning";
import type { Profile, ScheduleItem } from "@/lib/wedding";
import type { summarize } from "@/server/modules/planning/summary";
import { panel } from "@/features/weddings/shared";

export type Context = {
  kind: PageKind;
  profile: Profile;
  wedding: DashboardData["wedding"];
  members: DashboardData["members"];
  today: string;
  events: ScheduleItem[];
  archived: ScheduleItem[];
  rows: Row[];
  vendor?: OfKind<"vendors">;
  discover: boolean;
  places: boolean;
  summary: ReturnType<typeof summarize>;
};
export type Draft = {
  kind: Kind;
  row?: Row;
  vendorId?: string;
  expenseId?: string;
  eventId?: string;
  placeId?: string;
  category?: string;
};
export const box = panel + " p-4 sm:p-6";
export const title = "font-display text-headline-lg";
export const link =
  "focus-ring inline-flex min-h-control items-center gap-2 text-label-lg text-primary hover:underline";
export function eventName(ctx: Context, id: string) {
  return (
    ctx.events.find((e) => e.id === id)?.name ??
    (ctx.archived.find((e) => e.id === id)?.name ?? "Celebration") + " (archived)"
  );
}
export const maps = (value: string, id?: string) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(value) +
  (id ? "&query_place_id=" + encodeURIComponent(id) : "");
