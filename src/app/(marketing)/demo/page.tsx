import { Demo } from "@/features/marketing/demo";
import { weddingClock } from "@/lib/wedding";
import { connection } from "next/server";

export default async function Page() {
  await connection();
  return <Demo initial={weddingClock()} />;
}
