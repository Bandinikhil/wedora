import { GuestList } from "@/features/guests/list";
import { workspaceMember } from "@/server/common/pages";
import { readGuests } from "@/server/modules/guests/read";
import { readWedding } from "@/server/modules/weddings/service";
import { weddingClock } from "@/lib/wedding";

export default async function Page() {
  const { member, profile } = await workspaceMember();
  const [wedding, data] = await Promise.all([readWedding(member), readGuests(member)]);
  return (
    <GuestList
      key={member._id.toHexString()}
      googleClientId={process.env.GOOGLE_CONTACTS_CLIENT_ID?.trim()}
      profile={profile}
      wedding={wedding}
      {...data}
      initial={weddingClock()}
    />
  );
}
