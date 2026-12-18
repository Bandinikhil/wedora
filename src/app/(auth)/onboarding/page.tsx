import { redirect } from "next/navigation";
import { SessionSync } from "@/features/auth/session-sync";
import { Onboarding } from "@/features/weddings/onboarding";
import { Created } from "@/features/weddings/welcome";
import { privatePage, workspacePage } from "@/server/common/pages";

export default async function Page({ searchParams }: PageProps<"/onboarding">) {
  const { user, profile, member } = await privatePage();
  if (member) {
    if (member.role !== "admin" || (await searchParams).step !== "created") redirect("/dashboard");
    return (
      <>
        <SessionSync unavailable={false} />
        <Created data={(await workspacePage()).data} />
      </>
    );
  }
  return (
    <>
      <SessionSync unavailable={false} />
      <Onboarding key={user.id} profile={profile} userId={user.id} />
    </>
  );
}
