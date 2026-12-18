"use client";
import { useState } from "react";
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
  const { run, pending, error } = useRequest();
  const [message, setMessage] = useState("");
  const change = (
    <SignOutButton
      label="Switch account"
      plain
      destination={"/sign-in?next=" + encodeURIComponent("/join/" + token)}
    />
  );
  const { status, details } = result;
  const [icon, title, description] = states[status === "valid" ? "invalid" : status];
  async function respond(action: string) {
    setMessage("");
    const response = await run("member-invitations/" + token + "/" + action);
    if (!response) return;
    if (action === "accept") location.replace("/dashboard");
    else if (action === "decline") location.reload();
    else setMessage(response.message ?? "");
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
                As a {details.role}, you can view the wedding details, celebrations and active family members.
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
              {status === "verify" ? (
                <>
                  {verificationError && <Feedback error="The verification link has expired or is invalid." />}
                  <Button disabled={pending} onClick={() => respond("verify")}>
                    {pending
                      ? "Requesting…"
                      : message
                        ? "Resend verification email"
                        : "Send verification email"}
                  </Button>
                  {message && (
                    <p role="status" className="mt-4 text-primary">
                      {message}
                    </p>
                  )}
                </>
              ) : (
                <ButtonLink href="/dashboard">
                  {status === "accepted" || status === "conflict" ? "Go to dashboard" : "Back to home"}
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
