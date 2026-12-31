"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { Badge, Feedback, heading, Icon, panel, secondary, Top } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { formatDate, type Profile } from "@/lib/wedding";
import type { Review } from "@/server/modules/invitations/service";

const states = {
  expired: [
    "schedule",
    "This invitation has expired",
    "Invitation links are valid for 7 days. Ask the wedding Admin to resend your invitation.",
  ],
  invalid: [
    "link_off",
    "Invitation unavailable",
    "This invitation link is invalid or was revoked by the wedding Admin. Please request a fresh invitation.",
  ],
  wrong: [
    "person_off",
    "Signed in with a different email",
    "Switch to the account that received this invitation.",
  ],
  verify: [
    "mark_email_unread",
    "Verify your email to continue",
    "Request a verification link and open it to review your invitation.",
  ],
  conflict: ["block", "You already belong to a wedding", "Each account can be part of one wedding."],
  accepted: ["check_circle", "Invitation accepted", "This link has already been used."],
  declined: ["mail", "Invitation declined", "Ask the Admin for a new invitation if you change your mind."],
};

type VerificationTiming = { retryAt: number; asOf: number };

function VerificationButton({
  timing,
  pending,
  send,
}: {
  timing: VerificationTiming;
  pending: boolean;
  send: () => void;
}) {
  const waitMs = Math.max(0, timing.retryAt - timing.asOf);
  const [seconds, setSeconds] = useState(Math.ceil(waitMs / 1000));
  useEffect(() => {
    if (!waitMs) return;
    // Anchor the server's remaining time to the device clock, even if the clocks differ.
    const deadline = Date.now() + waitMs;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [waitMs]);
  return (
    <Button disabled={pending || seconds > 0} onClick={send}>
      {pending
        ? "Sending…"
        : seconds
          ? "Resend in " + seconds + "s"
          : timing.retryAt ? "Resend verification email" : "Send verification email"}
    </Button>
  );
}

export function Invitation({
  profile,
  token,
  result,
  verificationError,
}: {
  profile: Profile;
  token: string;
  result: Review;
  verificationError: boolean;
}) {
  const router = useRouter();
  const { status, details } = result;
  const { run, pending, error } = useRequest(({ code }) => {
    if (code === "RATE_LIMIT" || code === "UNAVAILABLE" || code === "MEMBERSHIP_EXISTS") router.refresh();
    // Use the refreshed countdown instead of leaving a fixed wait message after it ends.
    if (code === "RATE_LIMIT") return "";
  });
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<VerificationTiming | null>(null);
  const timing = status === "verify" ? (sent && sent.asOf > result.asOf ? sent : result) : null;
  useEffect(() => {
    if (status !== "verify") return;
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, status]);
  const change = (
    <SignOutButton
      label="Switch account"
      plain
      destination={"/sign-in?next=" + encodeURIComponent("/join/" + token)}
    />
  );
  const dashboard = status === "accepted" || status === "conflict";
  const [icon, title, description] = states[status === "valid" ? "invalid" : status];
  async function respond(action: string) {
    setMessage("");
    const response = await run("member-invitations/" + token + "/" + action);
    if (!response) return;
    if (action === "accept") location.replace("/dashboard");
    else if (action === "decline") location.reload();
    else if (response.verified) router.refresh();
    else if (response.retryAt && response.asOf) {
      setMessage(response.message ?? "");
      setSent({ retryAt: response.retryAt, asOf: response.asOf });
    }
  }
  return (
    <div className="flex min-h-dvh flex-col wrap-anywhere">
      <Top>
        <div className="md:hidden">{change}</div>
      </Top>
      <main className="grid flex-1 place-items-center px-4 py-8">
        <section className={panel + " w-full max-w-[580px] p-6 text-center md:p-10"}>
          {details ? (
            <>
              <div className="border-b border-outline pb-4 md:pb-6">
                <p className="text-label-md text-primary">Wedding invitation</p>
                <p className="my-2 text-on-surface-muted">{details.inviter} has invited you to help plan</p>
                <h1 className={heading}>{details.name}</h1>
              </div>
              <dl className="my-5 grid gap-3 rounded-md border border-outline bg-warm-surface p-4 text-left md:my-6 md:grid-cols-2 md:gap-4 md:p-5">
                {[
                  [
                    "Wedding date",
                    <span key="date">
                      <span className="hidden md:inline">{formatDate(details.date, true)}</span>
                      <span className="md:hidden">{formatDate(details.date)}</span>
                    </span>,
                  ],
                  ["Wedding city", details.city || "Undecided"],
                  ["Invited role", <Badge key="role" role={details.role} />],
                  ["Signed-in email", profile.email],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex min-w-0 justify-between gap-3 md:block">
                    <dt className="shrink-0 text-label-md text-on-surface-muted md:mb-1">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="flex gap-2 text-left text-on-surface-muted md:rounded-md md:border md:border-outline md:bg-canvas md:p-4 md:text-body-sm">
                <span className="hidden text-primary md:inline">
                  <Icon name="info" />
                </span>
                {details.role === "manager"
                  ? "As a manager, you can create, edit, archive and restore celebrations, manage guests, tasks, shopping, vendors and documents, and view expenses."
                  : "As a member, you can view the wedding details, celebrations, guests, RSVPs, expenses and documents. You can update the status of tasks and shopping assigned to you."}
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 md:mt-8">
                <Button disabled={pending} onClick={() => respond("accept")}>
                  Accept invitation
                </Button>
                <Button
                  disabled={pending}
                  variant="secondary"
                  className={secondary}
                  onClick={() => respond("decline")}
                >
                  Decline invitation
                </Button>
              </div>
            </>
          ) : (
            <>
              <span className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-warm-surface text-primary">
                <Icon name={icon} size={28} />
              </span>
              <h1 className={heading}>{title}</h1>
              <p className="my-4 text-on-surface-muted">{description}</p>
              {(status === "verify" || status === "wrong") && (
                <p className="mb-4">Signed in as {profile.email}</p>
              )}
              {timing ? (
                <>
                  {verificationError && !message && (
                    <Feedback error="The verification link has expired or is invalid." />
                  )}
                  <VerificationButton
                    key={timing.retryAt > timing.asOf ? timing.asOf : 0}
                    timing={timing}
                    pending={pending}
                    send={() => respond("verify")}
                  />
                  {message && (
                    <p role="status" className="mt-4 text-primary">
                      {message}
                    </p>
                  )}
                </>
              ) : (
                <ButtonLink href={dashboard ? "/dashboard" : "/"}>
                  {dashboard ? "Go to dashboard" : "Back to home"}
                </ButtonLink>
              )}
            </>
          )}
          <Feedback error={error} />
          <div className="mt-5 hidden text-body-sm text-on-surface-muted md:block">{change}</div>
        </section>
      </main>
    </div>
  );
}
