import Image from "next/image";
import Link from "next/link";
import couple from "@/features/marketing/assets/wedding-couple.webp";
import { AuthForm } from "./auth-form";

export function SignInPage({
  signingUp,
  registered,
  destination,
}: {
  destination: string;
  signingUp: boolean;
  registered: boolean;
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-content items-center gap-6 px-gutter-lg py-8 lg:grid-cols-2 lg:gap-16 lg:py-12">
      <div className="relative hidden h-full max-h-[48rem] min-h-[36rem] lg:block">
        <Image
          src={couple}
          alt=""
          fill
          sizes="(min-width: 1200px) 544px, 46vw"
          className="rounded-xl object-cover"
        />
      </div>
      <section className="mx-auto w-full max-w-sm" aria-labelledby="auth-heading">
        <Link
          href="/"
          className="focus-ring inline-flex items-center gap-2 rounded-control font-display text-headline-md"
        >
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-control bg-primary text-headline-sm text-on-primary"
          >
            W
          </span>
          Wedora
        </Link>
        <h1 id="auth-heading" className="mt-10 font-display text-display-lg-mobile sm:text-display-md">
          {signingUp ? "Create your account" : registered ? "Sign in to continue" : "Welcome back"}
        </h1>
        <p className="mt-2 mb-6 text-on-surface-muted">
          {registered
            ? "Use your email and password. If you already had an account, use your original password."
            : signingUp
              ? "Use your email to start planning together."
              : "Sign in with your email and password."}
        </p>
        <AuthForm destination={destination} key={String(signingUp)} signingUp={signingUp} />
        <p className="mt-6 text-center text-on-surface-muted">
          {signingUp ? "Already have an account?" : "New to Wedora?"}{" "}
          <Link
            href={{
              pathname: "/sign-in",
              query: {
                ...(!signingUp && { mode: "signup" }),
                ...(destination !== "/dashboard" && { next: destination }),
              },
            }}
            className="focus-ring rounded-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {signingUp ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </main>
  );
}
