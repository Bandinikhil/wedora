import { redirect } from "next/navigation";
import { workspaceMember } from "@/server/common/pages";
import { readWedding } from "@/server/modules/weddings/service";
import { studio } from "@/server/modules/experience/service";
import { Settings } from "@/features/weddings/settings";
export default async function Page() {
  const { profile, member } = await workspaceMember();
  if (member.role !== "admin") redirect("/dashboard");
  const [wedding, invite] = await Promise.all([readWedding(member), studio(member)]);
  return (
    <Settings
      key={member._id.toHexString()}
      {...{ profile, wedding }}
      today={invite.initial.date}
      invitation={invite.settings.published}
    />
  );
}
