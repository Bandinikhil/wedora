import { Dashboard } from "@/features/dashboard/dashboard";
import { workspacePage } from "@/server/common/pages";

export default async function Page() {
  const { membershipId, ...props } = await workspacePage();
  return <Dashboard key={membershipId} {...props} />;
}
