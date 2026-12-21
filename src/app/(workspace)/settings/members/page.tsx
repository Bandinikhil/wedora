import { Members } from "@/features/members/members";
import { workspacePage } from "@/server/common/pages";

export default async function Page({ searchParams }: PageProps<"/settings/members">) {
  const { membershipId, ...props } = await workspacePage();
  return <Members key={membershipId} {...props} invite={(await searchParams).invite === "1"} />;
}
