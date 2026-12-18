"use client";

import { useActionState, useState } from "react";
import { regexes } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { authClient } from "./client";
import { notifySessionChange } from "./session-sync";

const initialState = { name: "", email: "", error: "" };

function authError(status: number, code?: string) {
  if (status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (status >= 500) return "Sign-in is temporarily unavailable. Please try again shortly.";
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "The email or password is incorrect. Please try again.";
    case "INVALID_NAME":
      return "Enter a name of up to 100 characters.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    default:
      return "We couldn’t complete your request. Please try again.";
  }
}

export function AuthForm({ signingUp, destination }: { signingUp: boolean; destination: string }) {
  const [showPassword, setShowPassword] = useState(false);

  const [state, submit, pending] = useActionState(async (_previous: typeof initialState, fields: FormData) => {
    const name = String(fields.get("name") ?? "").trim();
    const email = String(fields.get("email")).trim().toLowerCase();
    if (signingUp && !name) {
      return { name, email, error: "Enter your name." };
    }
    if (!regexes.email.test(email)) {
      return { name, email, error: "Enter a valid email address." };
    }
    const credentials = { email, password: String(fields.get("password")) };
    try {
      const result = signingUp
        ? await authClient.signUp.email({ ...credentials, name })
        : await authClient.signIn.email(credentials);
      if (result.error) {
        return { name, email, error: authError(result.error.status, result.error.code) };
      }
      if (!signingUp) notifySessionChange();
      const next = destination === "/dashboard" ? "" : "&next="+encodeURIComponent(destination);
      window.location.replace(signingUp ? "/sign-in?mode=registered"+next : destination);
      return { name, email, error: "" };
    } catch {
      return { name, email, error: "Couldn’t connect. Check your connection and try again." };
    }
  }, initialState);

  return (
    <form action={submit} className="flex flex-col gap-5">
      {signingUp && (
        <Input label="Your name" name="name" defaultValue={state.name} autoComplete="name" maxLength={100} required />
      )}
      <Input label="Email address" name="email" type="email" defaultValue={state.email} autoComplete="email" required />
      <div className="relative">
        <Input
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete={signingUp ? "new-password" : "current-password"}
          minLength={signingUp ? 12 : undefined}
          maxLength={128}
          description={signingUp ? "Use at least 12 characters." : undefined}
          className="pr-16"
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          className="focus-ring absolute top-6 right-0 min-h-control cursor-pointer rounded-control px-3 text-label-lg text-primary hover:text-primary-hover"
        >
          {showPassword ? "Hide" : "Show"}
        </button>
      </div>
      {!pending && state.error && <p role="alert" className="text-error">{state.error}</p>}
      <Button type="submit" disabled={pending} className="mt-1">
        {pending ? "Please wait…" : signingUp ? "Create account" : "Sign in"}
      </Button>
    </form>
  );
}
