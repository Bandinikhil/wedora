import { PlanningPage } from "@/features/planning/page";
export default async function Page(props: PageProps<"/vendors/[vendorId]">) {
  return <PlanningPage kind="vendors" vendorId={(await props.params).vendorId} />;
}
