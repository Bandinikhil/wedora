import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SessionSync } from "@/features/auth/session-sync";
import { SignInPage } from "@/features/auth/sign-in-page";
import { getPublicSession } from "@/server/auth/service";

export const metadata: Metadata = {
  title: "Sign in or create an account | Wedora",
};

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  const { user, unavailable } = await getPublicSession();
  if (user) redirect("/");
  const { mode } = await searchParams;
  return (
    <>
      <SessionSync unavailable={unavailable} />
      <SignInPage signingUp={mode === "signup"} registered={mode === "registered"} />
    </>
  );
}
