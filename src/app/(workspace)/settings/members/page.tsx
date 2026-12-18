import { Members } from "@/features/members/members";
import { workspacePage } from "@/server/common/pages";

export default async function Page({ searchParams }: PageProps<"/settings/members">) {
  return <Members {...await workspacePage()} invite={(await searchParams).invite === "1"} />;
}
