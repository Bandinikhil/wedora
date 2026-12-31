import { notFound } from "next/navigation";
import { type PageKind, type Kind, rowsOf } from "@/lib/planning";
import { weddingClock } from "@/lib/wedding";
import { workspaceMember } from "@/server/common/pages";
import { readRows } from "@/server/modules/planning/service";
import { summarize } from "@/server/modules/planning/summary";
import { readWedding } from "@/server/modules/weddings/service";
import { readDirectory } from "@/server/modules/members/service";
import { readCelebrations } from "@/server/modules/events/service";
import { Planner } from "./planner";

export async function PlanningPage({
  kind,
  vendorId,
  discover = false,
}: {
  kind: PageKind;
  vendorId?: string;
  discover?: boolean;
}) {
  const { member, profile } = await workspaceMember();
  if (discover && member.role === "member") notFound();
  const include: Kind[] =
    kind === "shopping" || kind === "tasks" || discover
      ? [kind]
      : kind === "expenses"
        ? ["vendors", "expenses", "documents", "budgets"]
        : kind === "vendors" && !vendorId
          ? ["vendors", "expenses"]
          : ["vendors", "expenses", "documents"];
  const [wedding, events, archived, people, rows] = await Promise.all([
    readWedding(member),
    readCelebrations(member),
    readCelebrations(member, "archived"),
    readDirectory(member),
    readRows(member, include),
  ]);
  const vendor = rowsOf(rows, "vendors").find((r) => r.id === vendorId);
  if (vendorId && !vendor) notFound();
  const today = weddingClock().date;
  return (
    <Planner
      key={member._id.toHexString() + kind + vendorId}
      {...{ kind, profile, wedding, events, archived, rows, vendor, today, discover }}
      places={!!process.env.GOOGLE_MAPS_API_KEY}
      members={people.members}
      summary={summarize(rows, today)}
    />
  );
}
