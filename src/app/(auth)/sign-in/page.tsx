import type { Metadata } from "next";
import { returnPath } from "@/lib/wedding";
import { redirect } from "next/navigation";
import { SessionSync } from "@/features/auth/session-sync";
import { SignInPage } from "@/features/auth/sign-in-page";
import { getPublicSession } from "@/server/auth/service";

export const metadata: Metadata = {
  title: "Sign in or create an account | Vivahly",
};

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  const { user, unavailable } = await getPublicSession();
  const { mode, next } = await searchParams;
  const destination = returnPath(next);
  if (user) redirect(destination);
  return (
    <>
      <SessionSync unavailable={unavailable} />
      <SignInPage destination={destination} signingUp={mode === "signup"} registered={mode === "registered"} />
    </>
  );
}
