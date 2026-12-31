import { notFound } from "next/navigation";
import { connection } from "next/server";
import { workspaceMember } from "@/server/common/pages";
import { readWedding } from "@/server/modules/weddings/service";
import { studio, publicView } from "@/server/modules/experience/service";
import { Studio } from "./studio";
import { GuestView } from "./view";

export async function ExperiencePage() {
  const { member, profile } = await workspaceMember();
  const [wedding, data] = await Promise.all([readWedding(member), studio(member)]);
  return <Studio key={member._id.toHexString()} {...data} wedding={wedding} profile={profile} />;
}
export async function PublicPage({ token }: { token: string }) {
  await connection();
  const data = await publicView(token);
  if (!data) notFound();
  return (
    <main className="mx-auto max-w-4xl p-3 sm:py-10">
      <GuestView {...data} />
    </main>
  );
}
