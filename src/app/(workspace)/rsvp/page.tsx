import { Summary } from "@/features/guests/summary";
import { workspaceMember } from "@/server/common/pages";
import { readCelebrations } from "@/server/modules/events/service";
import { readSummary } from "@/server/modules/guests/read";
import { readWedding } from "@/server/modules/weddings/service";
import { bySchedule, weddingClock } from "@/lib/wedding";

export default async function Page() {
  const { member, profile } = await workspaceMember();
  const [wedding, events] = await Promise.all([readWedding(member), readCelebrations(member)]);
  const summary = await readSummary(member, events.sort(bySchedule));
  return (
    <Summary
      key={member._id.toHexString()}
      profile={profile}
      wedding={wedding}
      summary={summary}
      initial={weddingClock()}
    />
  );
}
