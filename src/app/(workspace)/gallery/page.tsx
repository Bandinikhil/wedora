import { Gallery } from "@/features/gallery/gallery";
import { weddingClock } from "@/lib/wedding";
import { workspaceMember } from "@/server/common/pages";
import { gallery } from "@/server/modules/gallery/service";
import { readWedding } from "@/server/modules/weddings/service";

export default async function Page({ searchParams }: PageProps<"/gallery">) {
  const { member, profile } = await workspaceMember();
  const { event } = await searchParams;
  const [wedding, data] = await Promise.all([
    readWedding(member),
    gallery(member, typeof event === "string" ? event : ""),
  ]);
  return (
    <Gallery
      key={member._id.toString() + data?.active}
      profile={profile}
      wedding={wedding}
      today={weddingClock().date}
      data={data}
    />
  );
}
