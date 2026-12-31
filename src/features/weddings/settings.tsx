"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Workspace } from "@/features/workspace/workspace";
import type { DashboardData } from "@/server/modules/dashboard/service";
import type { Profile, Details } from "@/lib/wedding";
import { DetailsForm } from "./details";
import { useRequest } from "./client";
import { heading, panel, Icon } from "./shared";

export function Settings({
  wedding,
  profile,
  today,
  invitation,
}: {
  wedding: DashboardData["wedding"];
  profile: Profile;
  today: string;
  invitation: boolean;
}) {
  const { name, bride, groom, date, city } = wedding;
  const [value, set] = useState<Details>({ name, bride, groom, date, city });
  const [message, show] = useState("");
  const router = useRouter();
  const { run, error, pending } = useRequest();
  return (
    <Workspace page="Settings" {...{ wedding, profile, today }}>
      <h1 className={heading}>Wedding settings</h1>
      <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
        <section className={panel + " space-y-4 p-5"}>
          <h2 className="font-display text-headline-lg">Wedding details</h2>
          {invitation && (
            <p className="rounded-md bg-champagne p-3">
              Changes to the couple, city and date will appear on the published invitation.
            </p>
          )}
          {message && (
            <p role="status" className="rounded-md bg-sage-tint p-3">
              {message}
            </p>
          )}
          <DetailsForm
            editing
            value={value}
            onChange={(v) => {
              set(v);
              show("");
            }}
            onBack={() => router.push("/dashboard")}
            pending={pending}
            error={error}
            onNext={async (details) => {
              if (await run("weddings/" + wedding.id, details, "PATCH")) {
                show("Wedding details saved.");
                set(details);
                router.refresh();
              }
            }}
          />
        </section>
        <section className={panel + " divide-y divide-outline px-5"}>
          {[
            ["Family & Members", "Manage access", "/settings/members"],
            ["Invitations", invitation ? "Published" : "Private", "/invitations"],
          ].map(([title, status, url]) => (
            <Link key={url} href={url} className="focus-ring flex items-center justify-between py-4">
              <span>
                {title}
                <span className="block text-body-sm text-on-surface-muted">{status}</span>
              </span>
              <Icon name="chevron_right" />
            </Link>
          ))}
        </section>
      </div>
    </Workspace>
  );
}
