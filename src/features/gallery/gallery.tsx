"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { gallery } from "@/server/modules/gallery/service";
import type { DashboardData } from "@/server/modules/dashboard/service";
import type { Profile } from "@/lib/wedding";
import type { Photo } from "@/lib/gallery";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/features/workspace/workspace";
import { Dialog } from "@/features/weddings/dialog";
import { Feedback, heading, Icon, inputClass, panel } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { styleFor } from "@/features/events/celebrations";
import { AlbumField, Glyph, Prints } from "./parts";
import { Photos } from "./photos";
import { Upload } from "./upload";
import { Links } from "./links";

type Data = Awaited<ReturnType<typeof gallery>>;
type Props = { wedding: DashboardData["wedding"]; profile: Profile; today: string; data: Data };
const route = (id: string) => (id ? "/gallery?event=" + id : "/gallery");
function revealAlbum(node: HTMLAnchorElement | null) {
  if (node?.parentElement) {
    const nav = node.parentElement;
    nav.scrollLeft = node.offsetLeft - nav.offsetLeft - 30;
  }
}

export function Gallery({ data, ...shell }: Props) {
  if (!data)
    return (
      <Workspace {...shell} page="Gallery">
        <h1 className={heading}>Gallery</h1>
        <section className={panel + " grid justify-items-center gap-4 p-8 text-center"}>
          <Prints />
          <h2 className="font-display text-headline-lg">Gallery is paused</h2>
          <p className="text-on-surface-muted">Photo viewing and uploads are turned off on this site.</p>
        </section>
      </Workspace>
    );
  return <Library {...shell} data={data} />;
}

function Library({ data, ...shell }: Props & { data: NonNullable<Data> }) {
  const { albums, initial, links, counts, active, writable } = data;
  const admin = shell.wedding.role === "admin" && writable;
  const review = active === "review";
  const album = albums.find((a) => a.id === active);
  const eventId = album && !album.archived ? album.id : "";
  const count = counts[active] ?? 0;
  const router = useRouter();
  const [updating, start] = useTransition();
  const [modal, show] = useState<"upload" | "links" | "edit" | "delete" | "share" | "reject" | null>(null);
  const [busy, uploading] = useState(false);
  const [photo, edit] = useState<Photo | null>(null);
  const [event, assign] = useState("");
  const [caption, describe] = useState("");
  const [selected, pick] = useState<string[] | null>(null);
  const [note, tell] = useState("");
  const [revision, reset] = useState(0);
  const { run, error, pending, setError } = useRequest();
  const blocked = updating || pending;
  function refresh() {
    start(() => {
      router.refresh();
      reset((n) => n + 1);
    });
  }
  function close() {
    if (modal === "upload") refresh();
    show(null);
    setError("");
  }
  async function save(body: object, message: string, openLinks = false) {
    if (await run("gallery", body)) {
      show(openLinks ? "links" : null);
      pick(null);
      tell(message);
      refresh();
    }
  }
  function toggle(id: string) {
    if (selected?.includes(id)) pick(selected.filter((p) => p !== id));
    else if ((selected?.length ?? 0) < 100) pick([...(selected ?? []), id]);
    else setError("Select up to 100 photos at once.");
  }
  const filters = [
    { id: "", name: "All photos", icon: "photo_library" },
    ...albums
      .filter((a) => !a.archived || counts[a.id] || active === a.id)
      .map((a) => ({
        id: a.id,
        name: a.name + (a.archived ? " (archived)" : ""),
        icon: styleFor(a.name).icon,
      })),
    ...(counts.unassigned || active === "unassigned"
      ? [{ id: "unassigned", name: "Unassigned", icon: "folder" }]
      : []),
  ];
  const upload = writable && !review && !album?.archived;
  const select = !!count && writable && (review || (admin && !album?.archived));
  return (
    <Workspace
      {...shell}
      page="Gallery"
      actions={
        <>
          {admin && (
            <Button
              variant="secondary"
              aria-label="Guest links"
              className="max-sm:!px-3"
              onClick={() => show("links")}
            >
              <Glyph name="link" />
              <span className="hidden sm:inline">Guest links</span>
            </Button>
          )}
          {upload && (
            <Button aria-label="Upload photos" className="max-sm:!px-3" onClick={() => show("upload")}>
              <Glyph name="upload" />
              Upload<span className="hidden sm:inline">photos</span>
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={heading}>Gallery</h1>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-body-sm text-on-surface-muted">
            <Glyph name="lock" size={15} />
            Private to your wedding · {counts[""]} {counts[""] === 1 ? "photo" : "photos"}
          </p>
        </div>
        {(counts.review > 0 || review) && (
          <Link
            href={route(review ? "" : "review")}
            className="focus-ring flex min-h-control items-center gap-2 rounded-control bg-champagne px-4 text-label-lg"
          >
            {review ? "Back to gallery" : "Needs review · " + counts.review}
          </Link>
        )}
      </div>
      {!review && (
        <nav
          aria-label="Photo albums"
          className="-mx-1 flex items-center gap-2 overflow-x-auto p-1 sm:flex-wrap"
        >
          {filters.map((f) => (
            <Link
              key={f.id}
              ref={active === f.id ? revealAlbum : undefined}
              aria-current={active === f.id ? "page" : undefined}
              href={route(f.id)}
              scroll={false}
              className="focus-ring flex min-h-11 max-w-full shrink-0 items-center gap-2 rounded-full border border-outline bg-white px-4 py-2 text-label-lg text-on-surface-muted transition-state hover:bg-sage-tint aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-white"
            >
              <Icon name={f.icon} size={17} />
              {f.name}
              {!!f.id && !!counts[f.id] && <span className="text-label-md opacity-85">{counts[f.id]}</span>}
            </Link>
          ))}
        </nav>
      )}
      {note && (
        <div className="flex items-center justify-between rounded-md bg-sage-tint px-4" role="status">
          <span>{note}</span>
          <button
            className="focus-ring grid size-11 place-items-center"
            aria-label="Dismiss"
            onClick={() => tell("")}
          >
            <Glyph name="close" />
          </button>
        </div>
      )}
      {review && (
        <div>
          <h2 className="font-display text-headline-lg">Guest submissions</h2>
          <p className="text-on-surface-muted">
            Only Admins and Managers see these photos. Approval adds them to the private gallery.
          </p>
        </div>
      )}
      {album?.archived && (
        <p className="text-on-surface-muted">
          This celebration is archived. Existing photos are still available.
        </p>
      )}
      {selected ? (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-md border border-outline bg-white p-2 shadow-card">
          <span className="mr-auto pl-2 text-label-lg">{selected.length} selected</span>
          <Button
            variant="ghost"
            disabled={blocked}
            onClick={() => {
              pick(null);
              setError("");
            }}
          >
            Cancel
          </Button>
          {review ? (
            <>
              <Button
                variant="secondary"
                disabled={blocked || !selected.length}
                onClick={() => show("reject")}
              >
                Reject
              </Button>
              <Button
                disabled={blocked || !selected.length}
                onClick={() => save({ action: "approve", ids: selected }, "Added to the private gallery.")}
              >
                Approve
              </Button>
            </>
          ) : (
            <Button disabled={!selected.length || blocked} onClick={() => show("share")}>
              <Glyph name="share" />
              Share selected
            </Button>
          )}
        </div>
      ) : (
        !!count && (
          <div className="flex items-center justify-between gap-2 border-t border-outline pt-4">
            <p className="text-label-lg text-on-surface-muted">
              {count} {count === 1 ? "photo" : "photos"} · Newest first
            </p>
            {select && (
              <Button variant="secondary" className="!px-3" onClick={() => pick([])}>
                <Glyph name="select" />
                Select photos
              </Button>
            )}
          </div>
        )
      )}
      {!modal && <Feedback error={error} />}
      {!initial.photos.length ? (
        <section
          className={
            panel +
            " flex flex-col items-center justify-center gap-7 overflow-hidden !bg-linear-to-br from-white to-warm-surface px-6 py-10 text-center sm:py-16 md:flex-row md:gap-10 md:text-left"
          }
        >
          <div>
            <Prints />
          </div>
          <div className="max-w-sm space-y-3">
            <h2 className="font-display text-headline-lg">
              {review
                ? "All caught up"
                : album
                  ? "No photos from " + album.name + " yet"
                  : active
                    ? "No unassigned photos"
                    : "Your first wedding photos"}
            </h2>
            <p className="text-on-surface-muted">
              {review
                ? "New guest photos will appear here for review."
                : upload
                  ? "Add a few favourite moments. You can organise them by celebration and choose which ones to share."
                  : "There are no photos here yet."}
            </p>
            {upload && (
              <Button className="mt-2" onClick={() => show("upload")}>
                <Glyph name="plus" />
                Add photos
              </Button>
            )}
          </div>
        </section>
      ) : (
        <Photos
          key={revision}
          {...{ initial, albums, selected: selected ?? undefined, filter: active }}
          toggle={selected ? toggle : undefined}
          edit={
            !review
              ? (p) => {
                  edit(p);
                  assign(p.eventId);
                  describe(p.caption);
                  show("edit");
                }
              : undefined
          }
          review={
            review && writable
              ? (p, approve) => {
                  if (approve) void save({ action: "approve", ids: [p.id] }, "Photo approved.");
                  else {
                    pick([p.id]);
                    show("reject");
                  }
                }
              : undefined
          }
        />
      )}
      {modal === "upload" && (
        <Dialog
          title="Upload photos"
          description="Only your wedding members can see new photos."
          pending={busy}
          close={close}
        >
          <Upload
            albums={albums}
            initial={eventId}
            busy={uploading}
            done={(n, id) => {
              show(null);
              pick(null);
              tell(n + (n === 1 ? " photo added." : " photos added."));
              if (active && id !== active && !(active === "unassigned" && !id)) router.push(route(id));
              else refresh();
            }}
          />
        </Dialog>
      )}
      {modal === "links" && (
        <Links
          {...{ albums, links, close, refresh }}
          initial={eventId}
          select={
            select && !review && !selected
              ? () => {
                  show(null);
                  pick([]);
                }
              : undefined
          }
        />
      )}
      {modal === "edit" && photo && (
        <Dialog title="Edit photo" pending={blocked} close={close}>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save(
                { action: "edit", id: photo.id, version: photo.version, eventId: event, caption },
                "Photo updated.",
              );
            }}
          >
            <div className="relative h-40 overflow-hidden rounded-md bg-canvas">
              <Image
                fill
                unoptimized
                className="object-contain"
                alt="Photo being edited"
                src={"/api/v1/gallery/" + photo.id + "?size=thumb"}
              />
            </div>
            <label className="grid gap-1 text-label-lg">
              Caption
              <input
                autoFocus
                className={inputClass}
                maxLength={200}
                placeholder="A moment to remember"
                value={caption}
                onChange={(e) => describe(e.target.value)}
              />
            </label>
            <AlbumField albums={albums} value={event} change={assign} />
            <Feedback error={error} />
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                variant="ghost"
                className="!px-2 !text-error"
                disabled={blocked}
                onClick={() => show("delete")}
              >
                <Glyph name="trash" />
                Delete photo
              </Button>
              <Button type="submit" disabled={blocked}>
                Save changes
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {modal === "share" && selected && (
        <Dialog title="Share selected photos" pending={blocked} close={close}>
          <p>
            Anyone with this link can view and save{" "}
            {selected.length === 1 ? "this photo" : "these " + selected.length + " photos"} for seven days.
            New photos stay private.
          </p>
          <div className="mt-3 grid max-h-44 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-5">
            {selected.map((id, index) => (
              <div key={id} className="relative aspect-square overflow-hidden rounded-md bg-canvas">
                <Image
                  fill
                  unoptimized
                  className="object-cover"
                  alt={"Selected photo " + (index + 1)}
                  src={"/api/v1/gallery/" + id + "?size=thumb"}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-body-sm text-warning">Local links only work on this computer.</p>
          <Feedback error={error} />
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={close} disabled={blocked}>
              Cancel
            </Button>
            <Button
              disabled={blocked}
              onClick={() =>
                save(
                  { action: "create", kind: "view", ids: selected, eventId },
                  "Viewing link created.",
                  true,
                )
              }
            >
              Create viewing link
            </Button>
          </div>
        </Dialog>
      )}
      {(modal === "delete" || modal === "reject") && (
        <Dialog
          title={modal === "delete" ? "Delete this photo?" : "Reject selected photos?"}
          close={close}
          pending={blocked}
        >
          <p>
            This permanently removes{" "}
            {modal === "delete"
              ? "the photo from this gallery and all its links"
              : "the selected submissions"}
            . You can’t undo this.
          </p>
          <Feedback error={error} />
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={close} disabled={blocked}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={blocked}
              onClick={() =>
                modal === "delete" && photo
                  ? save({ action: "delete", id: photo.id, version: photo.version }, "Photo deleted.")
                  : save({ action: "reject", ids: selected }, "Photos rejected.")
              }
            >
              Confirm {modal === "delete" ? "deletion" : "rejection"}
            </Button>
          </div>
        </Dialog>
      )}
    </Workspace>
  );
}
