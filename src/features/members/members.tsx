"use client";
import { Workspace, useWeddingClock } from "@/features/workspace/workspace";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { DashboardData } from "@/server/modules/dashboard/service";
import type { Profile } from "@/lib/wedding";

import { Avatar, Badge, Icon, panel, secondary } from "@/features/weddings/shared";
import { invitationStatus, MemberDialog, type MemberAction } from "./actions";

type Props = { profile: Profile; data: DashboardData };
type Row = DashboardData["members"][number] | DashboardData["invitations"][number];
function MemberList({
  title,
  rows,
  admin,
  open,
  pending = false,
}: {
  title: string;
  rows: Row[];
  admin: boolean;
  open: (state: MemberAction) => void;
  pending?: boolean;
}) {
  const grid =
    "lg:grid lg:grid-cols-[minmax(0,2.4fr)_1fr_1.25fr_minmax(250px,1.6fr)] lg:items-center lg:gap-4";
  return (
    <section>
      <h2 className="mb-3 text-headline-sm">
        {title} ({rows.length})
      </h2>
      {!rows.length ? (
        <p className={panel + " p-5 text-on-surface-muted"}>No {title.toLowerCase()}.</p>
      ) : (
        <div className="flex flex-col gap-3 lg:gap-0 lg:overflow-hidden lg:rounded-md lg:border lg:border-outline">
          <div
            aria-hidden="true"
            className={grid + " hidden bg-warm-surface px-5 py-3 text-label-md text-on-surface-muted"}
          >
            <span>{pending ? "Invited person" : "Member"}</span>
            <span>Role</span>
            <span>Status</span>
            <span className="text-right">{admin ? "Actions" : ""}</span>
          </div>
          {rows.map((row, index) => {
            const invited = "delivery" in row;
            const name = invited ? row.email.split("@")[0] : row.name;
            const label = invited ? invitationStatus(row) : "Active";
            const danger = secondary + " flex-1 !px-3 text-error lg:flex-none";
            const neutral = secondary + " flex-1 !bg-canvas !px-3 lg:flex-none";
            return (
              <article
                key={row.id}
                className={
                  grid +
                  " flex flex-wrap items-center gap-2.5 border-outline bg-surface p-4 max-lg:rounded-md max-lg:border lg:border-t lg:px-5"
                }
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={name} index={invited ? -1 : index} />
                  <div className="min-w-0">
                    <h3 className="font-medium">
                      {name}
                      {!invited && row.self && " (You)"}
                    </h3>
                    <p className="text-body-sm text-on-surface-muted">{row.email}</p>
                    {invited && (
                      <p className="text-label-md text-on-surface-muted capitalize lg:hidden">{row.role}</p>
                    )}
                  </div>
                </div>
                <div className={invited ? "hidden lg:block" : ""}>
                  <Badge role={row.role} />
                </div>
                <div className={invited ? "" : "max-lg:sr-only"}>
                  <span
                    className={
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-md " +
                      (invited ? "bg-warning-container text-warning" : "bg-sage-tint text-primary")
                    }
                  >
                    <span className="hidden lg:inline-flex">
                      <Icon name={invited ? "schedule" : "check_circle"} size={14} />
                    </span>
                    {label === "Pending invitation" ? (
                      <>
                        Pending<span className="hidden lg:inline">invitation</span>
                      </>
                    ) : (
                      label
                    )}
                  </span>
                </div>
                {!invited && row.role === "admin" ? (
                  <p className="hidden text-right text-body-sm text-on-surface-muted lg:block">
                    Wedding creator
                  </p>
                ) : (
                  admin && (
                    <div className="flex justify-end gap-2 border-outline max-lg:w-full max-lg:border-t max-lg:pt-2">
                      {invited ? (
                        <>
                          <Button
                            variant="secondary"
                            className={neutral}
                            onClick={() => open({ action: "resend", person: row })}
                          >
                            Resend<span className="hidden lg:inline">invitation</span>
                          </Button>
                          <Button
                            variant="secondary"
                            className={danger}
                            onClick={() => open({ action: "revoke", person: row })}
                          >
                            Revoke
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="secondary"
                            className={neutral}
                            onClick={() => open({ action: "role", person: row })}
                          >
                            Change role
                          </Button>
                          <Button
                            variant="secondary"
                            className={danger}
                            onClick={() => open({ action: "remove", person: row })}
                          >
                            Remove
                          </Button>
                        </>
                      )}
                    </div>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function Members({ data, profile, invite }: Props & { invite: boolean }) {
  const admin = data.wedding.role === "admin";
  const [state, open] = useState<MemberAction | null>(invite && admin ? { action: "invite" } : null);
  const [message, setMessage] = useState("");
  const now = useWeddingClock({ date: data.asOf, time: data.asOfTime });
  const expired = data.invitations.filter((i) => i.expired);
  const failed = data.invitations.filter((i) => !i.expired && i.delivery === "failed");
  return (
    <Workspace
      profile={profile}
      wedding={data.wedding}
      page="Family & Members"
      today={now.date}
      actions={
        admin && (
          <Button className="max-lg:!px-3" onClick={() => open({ action: "invite" })}>
            <Icon name="person_add" />
            Invite<span className="hidden lg:inline">member</span>
          </Button>
        )
      }
    >
      <div>
        <h1 className="font-display text-display-md-mobile lg:text-headline-lg">Family &amp; members</h1>
        <p className="mt-1.5 text-on-surface-muted">
          {admin
            ? "Manage the people helping you plan your wedding."
            : "Meet the people planning this wedding."}
        </p>
      </div>
      {message && (
        <p className="rounded-control bg-sage-tint p-3 text-primary" role="status">
          {message}
        </p>
      )}
      <MemberList title="Active members" rows={data.members} admin={admin} open={open} />
      {admin && (
        <MemberList
          title="Pending invitations"
          rows={data.invitations.filter((i) => !i.expired && i.delivery !== "failed")}
          admin
          open={open}
          pending
        />
      )}
      {admin && failed.length > 0 && (
        <MemberList title="Failed deliveries" rows={failed} admin open={open} pending />
      )}
      {admin && expired.length > 0 && (
        <MemberList title="Expired invitations" rows={expired} admin open={open} pending />
      )}

      {state && admin && (
        <MemberDialog
          state={state}
          testEmailOnly={data.testEmailOnly}
          wedding={data.wedding}
          close={(value) => {
            open(null);
            setMessage(value ?? "");
            if (invite) window.history.replaceState(null, "", "/settings/members");
          }}
        />
      )}
    </Workspace>
  );
}
