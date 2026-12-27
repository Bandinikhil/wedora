import { EventList } from "@/features/events/list";
import { workspaceMember } from "@/server/common/pages";
import { readCelebrations } from "@/server/modules/events/service";
import { readWedding } from "@/server/modules/weddings/service";
import { weddingClock } from "@/lib/wedding";

export default async function Page() {
  const { member, profile } = await workspaceMember();
  const [wedding, events, archived] = await Promise.all([
    readWedding(member),
    readCelebrations(member),
    readCelebrations(member, "archived"),
  ]);
  return (
    <EventList
      key={member._id.toHexString()}
      profile={profile}
      wedding={wedding}
      events={events}
      archived={archived}
      initial={weddingClock()}
    />
  );
}
