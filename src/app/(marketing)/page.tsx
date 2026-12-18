import type { Metadata } from "next";
import { SessionSync } from "@/features/auth/session-sync";
import { LandingPage } from "@/features/marketing/landing-page";
import { getPublicSession } from "@/server/auth/service";

export const metadata: Metadata = {
  title: "Wedora | Collaborative Indian wedding planning",
  description:
    "Plan every Indian wedding ceremony together. Manage guests, RSVPs, budgets, and family tasks in one shared workspace.",
};

export default async function Home() {
  const { user, unavailable } = await getPublicSession();
  return (
    <>
      <SessionSync unavailable={unavailable} />
      <LandingPage user={user} />
    </>
  );
}
