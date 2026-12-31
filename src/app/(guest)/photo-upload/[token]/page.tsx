import { notFound } from "next/navigation";
import { GuestGallery } from "@/features/gallery/guest";
import { guestPage } from "@/server/modules/gallery/service";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params }: PageProps<"/photo-upload/[token]">) {
  const { token } = await params;
  const data = await guestPage(token, "upload");
  if (!data) notFound();
  return <GuestGallery {...data} token={token} />;
}
