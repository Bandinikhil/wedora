"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Workspace } from "@/features/workspace/workspace";
import { Feedback, heading, panel } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { selectEvents, themes, type Publication } from "@/lib/experience";
import type { Profile } from "@/lib/wedding";
import type { studio } from "@/server/modules/experience/service";
import type { DashboardData } from "@/server/modules/dashboard/service";
import { GuestView, styles } from "./view";

function Share({ url }: { url: string }) {
  const [feedback, set] = useState("");
  function download() {
    const svg = document.getElementById("share-qr");
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "invitation-qr.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const [mock, show] = useState("");
  return (
    <section className={panel + " flex flex-wrap items-center gap-5 p-5"}>
      <div className="mx-auto grid justify-items-center">
        <QRCodeSVG id="share-qr" title="Scan to open" value={url} size={128} marginSize={4} />
        <Button variant="ghost" onClick={download}>
          Save QR code
        </Button>
      </div>
      <div className="min-w-0 flex-1 basis-64 space-y-2">
        <h2 className="text-title-md">Share the published invitation</h2>
        <a href={url} target="_blank" rel="noreferrer" className="focus-ring block text-primary underline">
          {url}
        </a>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                set("Link copied.");
              } catch {
                set("Select the link above and copy it manually.");
              }
            }}
          >
            Copy link
          </Button>
          <ButtonLink
            variant="secondary"
            target="_blank"
            rel="noreferrer"
            href={"https://wa.me/?text=" + encodeURIComponent("Join us for our wedding!\n" + url)}
          >
            WhatsApp ↗
          </ButtonLink>
          {["Email", "SMS"].map((method) => (
            <Button key={method} variant="ghost" onClick={() => show(method)}>
              {method} preview
            </Button>
          ))}
        </div>
        {mock && (
          <div className="rounded-control bg-warm-surface p-3">
            <p className="text-label-lg">{mock} preview · Nothing will be sent</p>
            {mock === "Email" && <p>Subject · Our wedding invitation</p>}
            <p>We’d love you to join us! Open our invitation at {url}</p>
            <Button variant="ghost" onClick={() => show("")}>
              Close preview
            </Button>
          </div>
        )}
        {feedback && <p role="status">{feedback}</p>}
      </div>
    </section>
  );
}
type Props = Awaited<ReturnType<typeof studio>> & { wedding: DashboardData["wedding"]; profile: Profile };
export function Studio({ events, wedding, profile, initial, settings, url }: Props) {
  const admin = wedding.role === "admin";
  const page = "Invitations";
  const [value, set] = useState(settings);
  const [version, versionSet] = useState(settings.version);
  const [confirm, ask] = useState(false);
  const [savedMessage, notify] = useState("");
  const { pending, error, run } = useRequest();
  const [refreshing, refresh] = useTransition();
  const router = useRouter();
  const busy = pending || refreshing;
  function change(patch: Partial<Publication>) {
    set({ ...value, ...patch });
    notify("");
    ask(false);
  }
  async function save(published: boolean) {
    const eventIds = value.eventIds.filter((id) => events.some((event) => event.id === id));
    const saved = await run(
      "weddings/" + wedding.id + "/invitations",
      { ...value, eventIds, version, published },
      "PATCH",
    );
    if (saved?.version) {
      versionSet(saved.version);
      notify(saved.message ?? "Saved.");
      refresh(() => router.refresh());
      ask(false);
    }
  }
  return (
    <Workspace {...{ profile, wedding, page }} today={initial.date}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className={heading}>{page}</h1>
          <p className="mt-1 text-on-surface-muted">
            {admin ? "Choose what your guests can see." : "Only the wedding Admin can edit and publish."}{" "}
            Personal RSVP links are shared separately.
          </p>
        </div>
        <span
          className={
            "rounded-full px-3 py-1 text-label-lg " + (settings.published ? "bg-sage-tint" : "bg-champagne")
          }
        >
          {settings.published ? "Published" : "Private draft"}
        </span>
      </div>
      {settings.published && url && <Share url={url} />}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
        <div className="grid min-w-0 gap-4">
          <section className={panel + " space-y-4 p-5"}>
            <fieldset disabled={!admin || busy} className="grid min-w-0 gap-4">
              <fieldset>
                <legend className="mb-2 text-title-md">Theme</legend>
                <div className="grid grid-cols-3 gap-2">
                  {themes.map((theme) => (
                    <button
                      key={theme}
                      aria-pressed={theme === value.theme}
                      onClick={() => change({ theme })}
                      className={
                        "focus-ring min-h-14 cursor-pointer rounded-md border font-display text-lg aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 " +
                        styles[theme]
                      }
                    >
                      {theme}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Textarea
                label="Welcome message"
                rows={3}
                maxLength={700}
                value={value.message}
                onChange={(e) => change({ message: e.target.value })}
              />
              <Textarea
                label="Family names or blessings"
                rows={2}
                maxLength={240}
                value={value.family}
                onChange={(e) => change({ family: e.target.value })}
              />
              <fieldset className="border-t border-outline pt-2">
                <legend className="text-title-md">Celebrations to include</legend>
                {!events.length && <p>Add a celebration to include it here.</p>}
                {events.map((e) => (
                  <label key={e.id} className="flex min-h-10 cursor-pointer items-center gap-3">
                    <input
                      className="size-4 accent-primary"
                      type="checkbox"
                      checked={value.eventIds.includes(e.id)}
                      onChange={(ev) =>
                        change({
                          eventIds: ev.target.checked
                            ? [...value.eventIds, e.id]
                            : value.eventIds.filter((id) => id !== e.id),
                        })
                      }
                    />
                    {e.name}
                  </label>
                ))}
              </fieldset>
              <div className="border-t border-outline pt-2">
                {(
                  [
                    ["venues", "Venues, addresses and maps"],
                    ["dressCode", "Dress codes"],
                    ["streams", "YouTube streams and recordings"],
                  ] as const
                ).map(([key, label]) => (
                  <label className="flex min-h-control cursor-pointer items-center gap-3" key={key}>
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={value[key]}
                      onChange={(e) => change({ [key]: e.target.checked })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-body-sm text-on-surface-muted">
              Names, wedding date, city and selected schedules update automatically.{" "}
              <Link className="focus-ring text-primary underline" href="/events">
                Manage celebrations and video links
              </Link>
            </p>
            {savedMessage && (
              <p role="status" className="rounded-control bg-sage-tint p-3">
                {savedMessage}
              </p>
            )}
            <Feedback error={error} />
            {admin &&
              (confirm ? (
                <div className="space-y-3 rounded-md bg-warning-container p-3">
                  <p>
                    {settings.published
                      ? "Unpublish and save this design privately? The current invitation link will stop working."
                      : "Anyone with the link will see the preview and future updates to these details."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={busy} onClick={() => save(!settings.published)}>
                      {settings.published ? "Confirm unpublish" : "Confirm publish"}
                    </Button>
                    <Button variant="secondary" disabled={busy} onClick={() => ask(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy}
                    variant={settings.published ? "primary" : "secondary"}
                    onClick={() => save(settings.published)}
                  >
                    {busy ? "Saving…" : settings.published ? "Update live page" : "Save draft"}
                  </Button>
                  <Button
                    disabled={busy}
                    variant={settings.published ? "secondary" : "primary"}
                    onClick={() => ask(true)}
                  >
                    {settings.published ? "Unpublish" : "Publish"}
                  </Button>
                  <a
                    href="#preview"
                    className="focus-ring inline-flex min-h-control items-center px-2 text-primary xl:hidden"
                  >
                    Preview ↓
                  </a>
                </div>
              ))}
          </section>
          <Link className={panel + " focus-ring p-4 text-primary hover:underline"} href="/guests">
            Share personal RSVP links from Guests &amp; RSVP →
          </Link>
        </div>
        <div className="min-w-0" id="preview">
          <p className="mb-2 text-label-lg text-on-surface-muted">Guest preview</p>
          <GuestView
            preview
            initial={initial}
            couple={wedding}
            design={value}
            events={selectEvents(events, value)}
          />
        </div>
      </div>
    </Workspace>
  );
}
