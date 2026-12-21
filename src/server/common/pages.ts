import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { returnPath } from "@/lib/wedding";
import { identity } from "@/server/auth/service";
import { membership } from "@/server/modules/members/service";
import { readDashboard } from "@/server/modules/dashboard/service";

export const privatePage = cache(async (path?: string) => {
  const user = await identity();
  if (!user) redirect(path ? "/sign-in?next=" + encodeURIComponent(returnPath(path)) : "/sign-in");
  return { user, profile: { name: user.name, email: user.email }, member: await membership(user) };
});
export const workspaceMember = cache(async () => {
  const { profile, member } = await privatePage();
  if (!member) redirect("/onboarding");
  return { profile, member };
});
export const workspacePage = cache(async () => {
  const { profile, member } = await workspaceMember();
  // A membership identifies both the account and the wedding, including a new enrollment.
  return { membershipId: member._id.toHexString(), profile, data: await readDashboard(member) };
});
