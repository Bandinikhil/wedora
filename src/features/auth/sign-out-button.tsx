"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "./client";
import { notifySessionChange } from "./session-sync";

export function SignOutButton({
  label = "Sign out",
  destination = "/",
  plain = false,
}: {
  label?: string;
  destination?: string;
  plain?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    // Keep the menu button focusable during the request so blur cannot hide a failed logout.
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      const { data, error } = await authClient.signOut();
      if (!error && data?.success) {
        notifySessionChange();
        window.location.replace(destination);
        return;
      }
    } catch {
      // Network failures and API errors both leave sign-out unconfirmed.
    }
    setPending(false);
    setFailed(true);
  }

  return (
    <div className="relative">
      {plain ? (
        <button
          type="button"
          className="focus-ring min-h-control cursor-pointer font-medium hover:underline"
          onClick={signOut}
          aria-disabled={pending}
          aria-busy={pending}
        >
          {pending ? "Signing out…" : label}
        </button>
      ) : (
        <Button variant="secondary" onClick={signOut} disabled={pending} className="whitespace-nowrap">
          {pending ? "Signing out…" : "Sign out"}
        </Button>
      )}
      {failed && (
        <p
          role="alert"
          className={
            plain
              ? "mt-1 rounded-control bg-error-container p-2 text-error"
              : "absolute top-full right-0 mt-2 w-56 rounded-control bg-error-container p-3 text-error"
          }
        >
          Couldn’t sign out. Please try again.
        </p>
      )}
    </div>
  );
}
