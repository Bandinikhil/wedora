"use client";
import Image from "next/image";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Album, ShareLink } from "@/lib/gallery";
import { Button, IconButton } from "@/components/ui/button";
import { Feedback } from "@/features/weddings/shared";
import { Dialog } from "@/features/weddings/dialog";
import { useRequest } from "@/features/weddings/client";
import { AlbumField, Glyph } from "./parts";

function QR({ link }: { link: ShareLink }) {
  const [feedback, set] = useState("");
  function save() {
    const svg = document.getElementById("qr-" + link.id);
    if (!svg) return;
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }),
    );
    const anchor = document.createElement("a");
    anchor.download = link.kind === "upload" ? "add-photos.svg" : "shared-gallery.svg";
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <QRCodeSVG id={"qr-" + link.id} title="Gallery QR code" value={link.url} size={112} marginSize={3} />
      <div className="min-w-0 flex-1 basis-56">
        <a
          className="focus-ring break-all text-body-sm text-primary underline"
          href={link.url}
          target="_blank"
          rel="noreferrer"
        >
          Open {link.kind === "upload" ? "upload page" : "shared gallery"} ↗
        </a>
        <div className="mt-2 flex flex-wrap gap-1">
          <Button
            variant="secondary"
            className="!px-3"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link.url);
                set("Link copied.");
              } catch {
                set("Copy the address from the link above.");
              }
            }}
          >
            <Glyph name="link" />
            Copy link
          </Button>
          <Button variant="ghost" className="!px-2" onClick={save}>
            <Glyph name="download" />
            Save QR
          </Button>
        </div>
        <span role="status" className="text-body-sm text-primary">
          {feedback}
        </span>
      </div>
    </div>
  );
}

export function Links({
  albums,
  links,
  initial,
  close,
  refresh,
  select,
}: {
  albums: Album[];
  links: ShareLink[];
  initial: string;
  close: () => void;
  refresh: () => void;
  select?: () => void;
}) {
  const [eventId, choose] = useState(initial);
  const [confirm, ask] = useState<{ id: string; action: "rotate" | "revoke" } | null>(null);
  const { run, pending, error } = useRequest();
  const [message, tell] = useState("");
  async function save(op: object, msg: string) {
    tell("");
    if (await run("gallery", op)) {
      ask(null);
      refresh();
      tell(msg);
    }
  }
  return (
    <Dialog
      title="Guest links"
      description="Upload and viewing links are separate. Each expires after seven days."
      close={close}
      pending={pending}
    >
      <div className="grid gap-4">
        <p className="rounded-md bg-warning-container p-3 text-body-sm text-warning">
          Local testing only. Open links on this computer. A phone cannot reach a localhost QR code.
        </p>
        <section className="grid gap-3">
          <h3 className="text-title-md">Collect guest photos</h3>
          <p className="text-body-sm text-on-surface-muted">
            Guests can send photos without seeing the gallery. You or a Manager can review each submission.
          </p>
          <AlbumField
            albums={albums}
            value={eventId}
            change={choose}
            empty="Whole wedding"
            disabled={pending}
          />
          <Button
            disabled={pending}
            onClick={() =>
              save({ action: "create", kind: "upload", eventId, ids: [] }, "Upload link created.")
            }
          >
            <Glyph name="plus" />
            Create upload link
          </Button>
          {select && (
            <Button disabled={pending} variant="secondary" onClick={select}>
              <Glyph name="select" />
              Select photos to share
            </Button>
          )}
        </section>
        <Feedback error={error} />
        <span role="status" className="text-primary">
          {message}
        </span>
        {links.map((l) => {
          const album = albums.find((a) => a.id === l.eventId);
          return (
            <section key={l.id} className="grid gap-2 border-t border-outline pt-4">
              <h3 className="text-title-md">
                {l.kind === "upload" ? "Upload only" : "View only"} · {album?.name || "Wedding"}
                {l.kind === "view" ? " · " + l.ids.length + " selected" : ""}
              </h3>
              <p className="text-body-sm text-on-surface-muted">
                {album?.archived
                  ? "Paused while this celebration is archived"
                  : "Expires " +
                    new Date(l.expires).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
              </p>
              {!album?.archived && <QR key={l.url} link={l} />}
              {!!l.ids.length && (
                <details>
                  <summary className="cursor-pointer py-2 text-primary">Manage shared photos</summary>
                  <div className="grid grid-cols-3 gap-2">
                    {l.ids.map((id) => (
                      <div key={id} className="relative aspect-square overflow-hidden rounded-md">
                        <Image
                          alt=""
                          src={"/api/v1/gallery/" + id + "?size=thumb"}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                        <IconButton
                          className="absolute top-0 right-0"
                          aria-label="Remove from shared gallery"
                          disabled={pending}
                          onClick={() =>
                            save({ action: "unshare", photo: id, id: l.id }, "Photo removed from the link.")
                          }
                        >
                          <Glyph name="close" />
                        </IconButton>
                      </div>
                    ))}
                  </div>
                </details>
              )}
              {confirm?.id === l.id ? (
                <div className="space-y-2">
                  <p>This link and its QR code will stop working.</p>
                  <Button
                    disabled={pending}
                    variant="destructive"
                    onClick={() =>
                      save(confirm, confirm.action === "rotate" ? "New link created." : "Link revoked.")
                    }
                  >
                    Confirm {confirm.action === "rotate" ? "replacement" : "revocation"}
                  </Button>
                  <Button variant="ghost" onClick={() => ask(null)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={pending || album?.archived}
                    className="!px-2"
                    variant="ghost"
                    onClick={() => ask({ id: l.id, action: "rotate" })}
                  >
                    Replace link
                  </Button>
                  <Button
                    disabled={pending}
                    className="!px-2 !text-error"
                    variant="ghost"
                    onClick={() => ask({ id: l.id, action: "revoke" })}
                  >
                    Revoke link
                  </Button>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
