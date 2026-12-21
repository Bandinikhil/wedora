import { notFound } from "next/navigation";
import { EventDetails } from "@/features/dashboard/dashboard";
import { workspaceMember } from "@/server/common/pages";
import { readCelebrations } from "@/server/modules/events/service";

export default async function Page({ params }: PageProps<"/events/[eventId]">) {
  const { profile, member } = await workspaceMember();
  const { eventId } = await params;
  if (!/^[a-f0-9]{24}$/.test(eventId)) notFound();
  const [event] = await readCelebrations(member, eventId);
  if (!event) notFound();
  return (
    <EventDetails
      key={member._id.toHexString() + "/" + event.id}
      profile={profile}
      role={member.role}
      weddingId={member.wedding_id.toHexString()}
      event={event}
    />
  );
}
