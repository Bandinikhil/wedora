import { notFound } from "next/navigation";
import { EventDetails } from "@/features/events/details";
import { weddingClock } from "@/lib/wedding";
import { workspaceMember } from "@/server/common/pages";
import { readCelebration, neighbours } from "@/server/modules/events/service";
import { readWedding } from "@/server/modules/weddings/service";

export default async function Page({ params }: PageProps<"/events/[eventId]">) {
  const { profile, member } = await workspaceMember();
  const { eventId } = await params;
  if (!/^[a-f0-9]{24}$/.test(eventId)) notFound();
  const [event, wedding, adjacent] = await Promise.all([
    readCelebration(member, eventId),
    readWedding(member),
    neighbours(member, eventId),
  ]);
  if (!event) notFound();
  return (
    <EventDetails
      key={member._id.toHexString() + "/" + event.id}
      profile={profile}
      wedding={wedding}
      event={event}
      adjacent={adjacent}
      initial={weddingClock()}
    />
  );
}
