import type { Metadata } from "next";
import { LandingPage } from "@/features/marketing/landing-page";

export const metadata: Metadata = {
  title: "Wedora | Collaborative Indian wedding planning",
  description:
    "Plan every Indian wedding ceremony together. Manage guests, RSVPs, budgets, and family tasks in one shared workspace.",
};

export default function Home() {
  return <LandingPage />;
}
