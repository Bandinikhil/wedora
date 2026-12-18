"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const channelName = "wedora-session";

export function notifySessionChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage("refresh");
  channel.close();
}

export function SessionSync({ unavailable }: { unavailable: boolean }) {
  const router = useRouter();
  useEffect(() => {
    // Only send a signal. The server verifies the cookie and supplies the new identity.
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(channelName);
    const refresh = () => router.refresh();
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };
    if (channel) channel.onmessage = refresh;
    else window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", onShow);
    return () => {
      channel?.close();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", onShow);
    };
  }, [router]);
  if (!unavailable) return null;
  return (
    <div role="status" className="bg-warning-container px-4 py-3 text-center text-warning">
      We couldn’t check your session. You may still be signed in.{" "}
      <button type="button" onClick={() => router.refresh()} className="focus-ring cursor-pointer underline">
        Retry
      </button>
    </div>
  );
}
