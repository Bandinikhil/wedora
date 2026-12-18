import { Dashboard } from "@/features/dashboard/dashboard";
import { workspacePage } from "@/server/common/pages";

export default async function Page() {
  return <Dashboard {...await workspacePage()} />;
}
