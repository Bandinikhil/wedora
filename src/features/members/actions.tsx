"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/features/weddings/client";
import { Dialog } from "@/features/weddings/dialog";
import { Feedback, inputClass, secondary } from "@/features/weddings/shared";
import type { DashboardData } from "@/server/modules/dashboard/service";

export function invitationStatus(row: DashboardData["invitations"][number]) {
  if (row.expired) return "Expired";
  switch (row.delivery) {
    case "failed":
      return "Delivery failed";
    case "processing":
      return "Sending…";
    case "local":
      return "Saved to local outbox";
    case "queued":
      return "Pending invitation";
  }
}

export type MemberAction =
  | { action: "invite" }
  | { action: "remove" | "role"; person: DashboardData["members"][number] }
  | { action: "resend" | "revoke"; person: DashboardData["invitations"][number] };
const actions = {
  invite: ["Invite someone to plan with you", "Send invitation"],
  remove: ["Remove member?", "Remove member"],
  role: ["Change role", "Save changes"],
  resend: ["Resend invitation?", "Resend invitation"],
  revoke: ["Revoke invitation?", "Revoke invitation"],
};

export function MemberDialog({
  state,
  testEmailOnly,
  wedding,
  close,
}: {
  state: MemberAction;
  testEmailOnly: boolean;
  wedding: DashboardData["wedding"];
  close: (message?: string) => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [retry, setRetry] = useState<{ id: string; email: string } | null>(null);
  const [stale, setStale] = useState(false);
  const { error, pending, run } = useRequest(({ code, invitationId }) => {
    if (code === "INVITATION_CHANGED" || (code === "TEST_RECIPIENT" && state.action === "resend")) {
      setStale(true);
    }
    if (code === "TEST_RECIPIENT") setRetry(null);
    if (code === "MAIL_FAILED" && invitationId && state.action === "invite") {
      setRetry({ id: invitationId, email });
    }
  });
  const { action } = state;
  const [title, submit] = actions[action];
  const destructive = action === "remove" || action === "revoke";
  const description =
    state.action === "invite"
      ? "Send a private email invitation to join " + wedding.name + "."
      : state.person.email +
        " " +
        {
          remove: "will lose access to this wedding.",
          revoke: "will no longer be able to use this invitation.",
          resend: "is the recipient of this invitation. The previous link will stop working.",
          role: "will have the selected role.",
        }[state.action];
  return (
    <Dialog
      title={retry ? "Retry invitation" : title}
      description={
        retry ? "Resend the invitation to " + retry.email + ". The previous link will stop working." : description
      }
      pending={pending}
      close={() => close()}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          const path = "weddings/" + wedding.id + "/members/";
          const target = retry
            ? "invitations/" + retry.id
            : state.action === "invite"
              ? "invite"
              : (action === "resend" || action === "revoke" ? "invitations/" : "") + state.person.id;
          const result = await run(
            path + target,
            data,
            destructive ? "DELETE" : action === "role" ? "PATCH" : "POST",
          );
          router.refresh();
          if (result) close(result.message);
        }}
      >
        {testEmailOnly && (action === "invite" || action === "resend") && (
          <p id="test-email-hint" className="mb-4 rounded-control bg-warning-container p-3 text-body-sm text-warning">
            <strong>Resend test mode.</strong> Only the email address registered with Resend can receive
            invitations. Use a different Vivahly account as the wedding Admin.
          </p>
        )}
        {action === "invite" && !retry && (
          <label className="mb-5 block text-label-lg">
            Email address{" "}
            <span aria-hidden="true" className="text-error">
              *
            </span>
            <input
              type="email"
              aria-describedby={testEmailOnly ? "test-email-hint" : undefined}
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={pending}
              required
              autoComplete="off"
              maxLength={254}
              className={inputClass + " mt-1.5"}
              placeholder="Enter email address"
            />
          </label>
        )}
        {!retry && (state.action === "invite" || state.action === "role") && (
          <fieldset className="grid gap-2" disabled={pending}>
            <legend className="mb-1.5 text-label-lg">Role selection</legend>
            {["manager", "member"].map((role) => (
              <label
                key={role}
                className="flex cursor-pointer items-center gap-3 rounded-md border border-outline bg-canvas p-3.5 has-checked:border-primary has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary"
              >
                <input
                  type="radio"
                  name="role"
                  value={role}
                  className="size-4 shrink-0 accent-primary"
                  defaultChecked={state.action === "invite" ? role === "member" : role === state.person.role}
                />
                <span>
                  <strong className="block text-label-lg capitalize">{role}</strong>
                  <span className="text-body-sm text-on-surface-muted">
                    {role === "manager"
                      ? "Manage celebrations, guests and RSVPs, tasks, shopping, vendors and documents. View expenses."
                      : "View plans, guests, expenses and documents. Update assigned tasks and shopping."}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <Feedback error={error} />
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-outline pt-3 sm:flex sm:justify-end">
          <Button variant="secondary" className={secondary} disabled={pending} onClick={() => close()}>
            {stale ? "Close" : "Cancel"}
          </Button>
          <Button
            type="submit"
            variant={destructive ? "destructive" : "primary"}
            className="max-sm:!px-2"
            disabled={pending || stale}
          >
            {pending
              ? action === "invite" || action === "resend" ? "Sending…" : "Please wait…"
              : retry ? "Retry delivery" : submit}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
