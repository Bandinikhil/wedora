"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "./client";
import { notifySessionChange } from "./session-sync";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    try {
      const { data, error } = await authClient.signOut();
      if (!error && data?.success) {
        notifySessionChange();
        window.location.replace("/");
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
      <Button variant="secondary" onClick={signOut} disabled={pending} className="whitespace-nowrap">
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      {failed && (
        <p role="alert" className="absolute top-full right-0 mt-2 w-56 rounded-control bg-error-container p-3 text-error">
          Couldn’t sign out. Please try again.
        </p>
      )}
    </div>
  );
}
