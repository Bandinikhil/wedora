"use client";
import Image from "next/image";
import { Button, ButtonLink } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { Account } from "./account";
import type { Profile } from "@/lib/wedding";
import type { DashboardData } from "@/server/modules/dashboard/service";
import mandap from "./assets/mandap.webp";
import envelope from "./assets/envelope.webp";
import wreath from "./assets/wreath.webp";
import { Feedback, heading, Icon, inputClass, panel, secondary, Top } from "./shared";
import { useRequest } from "./client";

export function Welcome({ profile, go }: { profile: Profile; go: (step: string) => void }) {
  const first = profile.name.split(/\s+/)[0];
  return (
    <>
      <Top>
        <Account profile={profile} />
      </Top>
      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col justify-center px-4 py-6 md:px-6 md:py-12 md:text-center">
        <h1 className={heading}>Welcome to Vivahly, {first}</h1>
        <p className="mt-2 text-on-surface-muted md:mt-3 md:text-body-lg">
          Every celebration begins with a little planning.
        </p>
        <div className="mt-6 grid gap-4 text-left md:mt-10 md:grid-cols-2 md:gap-6">
          {[true, false].map((create) => {
            const title = create ? "Create a wedding" : "Join a wedding";
            return (
              <section key={title} className={panel + " flex flex-col p-5 md:p-8"}>
                <Image
                  src={create ? mandap : envelope}
                  priority={create}
                  alt=""
                  sizes="(min-width:768px) 420px, 90vw"
                  className="aspect-[4/3] w-full rounded-md border border-outline object-cover"
                />
                <h2 className="mt-4 font-display text-headline-lg md:mt-5">{title}</h2>
                <p className="mt-2 mb-4 flex-1 text-on-surface-muted md:mb-8">
                  {create
                    ? "Start planning your special day and bring everyone together."
                    : "Help your family plan a celebration you’ve been invited to."}
                </p>
                <Button
                  variant={create ? "primary" : "secondary"}
                  className={create ? "" : secondary}
                  onClick={() => go(create ? "details" : "join")}
                >
                  {title}
                  <Icon name={create ? "arrow_forward" : "mail"} />
                </Button>
              </section>
            );
          })}
        </div>
        <footer className="mt-8 flex flex-wrap items-center justify-center gap-1 text-center text-label-md text-on-surface-muted">
          Signed in as {profile.email} · <SignOutButton plain />
        </footer>
      </main>
    </>
  );
}
export function PasteLink({ profile, back }: { profile: Profile; back: () => void }) {
  const { run, error, pending } = useRequest();
  return (
    <>
      <Top>
        <span className="hidden md:inline">Signed in as </span>
        {profile.email}
      </Top>
      <main className="grid flex-1 place-items-center px-4 py-8">
        <form
          className={panel + " w-full max-w-[560px] p-5 md:p-8"}
          onSubmit={async (e) => {
            e.preventDefault();
            const result = await run("member-invitations/resolve", {
              url: new FormData(e.currentTarget).get("url"),
            });
            if (result?.path) location.assign(result.path);
          }}
        >
          <Image
            alt=""
            src={envelope}
            className="aspect-video w-full rounded-md border border-outline object-cover"
          />
          <h1 className={heading + " mt-5 md:mt-6"}>Join your family’s wedding</h1>
          <p className="mt-2 mb-5 text-on-surface-muted md:mb-6">
            <span className="hidden md:inline">Vivahly workspaces are private. </span>Ask the wedding Admin for
            an email invitation, then paste the invitation link below.
          </p>
          <label className="text-label-lg">
            Wedding invitation link
            <input
              className={inputClass + " mt-1.5"}
              name="url"
              type="url"
              placeholder="Paste invitation link"
              required
              maxLength={2048}
            />
          </label>
          <Feedback error={error} />
          <div className="mt-5 flex justify-between gap-3 border-t border-outline pt-3">
            <Button variant="secondary" className={secondary} onClick={back}>
              Back
            </Button>
            <Button type="submit" disabled={pending} className="max-md:flex-1">
              {pending ? "Checking…" : "View invitation"}{" "}
              <span className="hidden md:inline">
                <Icon name="arrow_forward" />
              </span>
            </Button>
          </div>
        </form>
      </main>
    </>
  );
}
export function Created({ data }: { data: DashboardData }) {
  const { wedding, events } = data;
  return (
    <div className="flex min-h-dvh flex-col wrap-anywhere">
      <Top />
      <main className="grid flex-1 place-items-center px-4 py-6 text-center">
        <section className={panel + " w-full max-w-[560px] p-6 md:p-10"}>
          <Image
            src={wreath}
            alt=""
            className="mx-auto size-28 rounded-full border border-outline object-cover md:size-36"
          />
          <p className="mt-6 hidden text-label-md text-primary md:block">Workspace ready</p>
          <h1 className={heading + " mx-auto mt-5 max-w-[360px] text-balance md:mt-2"}>
            Your wedding workspace is ready!
          </h1>
          <p className="mt-2 text-on-surface-muted">Bring your family together and start planning.</p>
          <div className="my-5 rounded-md border border-outline bg-warm-surface p-4 md:my-6 md:p-5">
            <h2 className="font-display text-headline-lg">{wedding.name}</h2>
            <p className="mt-2 text-body-sm text-on-surface-muted">
              {wedding.city && (
                <>
                  <span className="hidden md:inline">
                    <Icon name="location_on" />
                  </span>{" "}
                  {wedding.city} ·{" "}
                </>
              )}{" "}
              <span className="hidden md:inline">
                <Icon name="event" />
              </span>{" "}
              {events.length} celebration{events.length === 1 ? "" : "s"} added
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 md:mt-8">
            <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
            <ButtonLink variant="secondary" className={secondary} href="/settings/members?invite=1">
              Invite family members
            </ButtonLink>
          </div>
        </section>
      </main>
    </div>
  );
}
