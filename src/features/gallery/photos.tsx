"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/features/weddings/shared";
import type { Album, Photo, PhotoPage } from "@/lib/gallery";
import { Glyph, Picture } from "./parts";

type Props = {
  initial: PhotoPage;
  albums?: Album[];
  filter?: string;
  token?: string;
  selected?: string[];
  toggle?: (id: string) => void;
  edit?: (photo: Photo) => void;
  review?: (photo: Photo, approve: boolean) => void;
};
const tool =
  "focus-ring grid size-11 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-white";
function Viewer({
  photos,
  index,
  base,
  albums,
  move,
  close,
  edit,
  review,
}: { photos: Photo[]; index: number; base: string; move: (n: number) => void; close: () => void } & Pick<
  Props,
  "albums" | "edit" | "review"
>) {
  const ref = useRef<HTMLDialogElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const photo = photos[index];
  const event = albums?.find((a) => a.id === photo.eventId)?.name;
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function shift(by: number) {
    setZoom(false);
    move((index + by + photos.length) % photos.length);
  }
  function enlarge() {
    setZoom(!zoom);
    requestAnimationFrame(() => {
      const el = pane.current;
      if (el) el.scrollTo((el.scrollWidth - el.clientWidth) / 2, (el.scrollHeight - el.clientHeight) / 2);
    });
  }
  return (
    <dialog
      ref={ref}
      aria-label="Photo viewer"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          shift(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[#121b17] text-white backdrop:bg-black"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-label-lg tabular-nums" aria-live="polite">
            {index + 1} / {photos.length}
          </span>
          <div className="flex items-center gap-2">
            {photo.editable && edit && (
              <button className={tool} aria-label="Edit photo" onClick={() => edit(photo)}>
                <Glyph name="edit" />
              </button>
            )}
            <button className={tool} aria-label={zoom ? "Zoom out" : "Zoom in"} onClick={enlarge}>
              <Glyph name={zoom ? "shrink" : "zoom"} />
            </button>
            <button className={tool} aria-label="Close viewer" onClick={close}>
              <Glyph name="close" size={22} />
            </button>
          </div>
        </div>
        <div className="relative min-h-0 flex-1">
          <div
            ref={pane}
            className="h-full overflow-auto"
            onTouchStart={(e) => {
              start.current = e.touches.length === 1 ? e.touches[0].clientX : null;
            }}
            onTouchEnd={(e) => {
              if (!zoom && start.current !== null) {
                const d = start.current - e.changedTouches[0].clientX;
                if (Math.abs(d) > 55) shift(d > 0 ? 1 : -1);
              }
              start.current = null;
            }}
          >
            <button
              aria-label={zoom ? "Fit image" : "Enlarge image"}
              onClick={enlarge}
              className={
                "focus-ring relative block " +
                (zoom ? "h-[200%] w-[200%] cursor-zoom-out" : "size-full cursor-zoom-in")
              }
            >
              <Picture
                key={photo.id}
                src={base + "/" + photo.id + "?size=preview"}
                large
                alt={photo.caption || event || "Wedding photo"}
              />
            </button>
          </div>
          {photos.length > 1 &&
            (["left", "right"] as const).map((side, i) => (
              <button
                key={side}
                className={
                  tool +
                  " absolute top-1/2 -translate-y-1/2 !bg-black/45 " +
                  (i ? "right-2 sm:right-6" : "left-2 sm:left-6")
                }
                aria-label={i ? "Next photo" : "Previous photo"}
                onClick={() => shift(i ? 1 : -1)}
              >
                <Glyph name={side} size={22} />
              </button>
            ))}
        </div>
        <div className="max-h-[28dvh] overflow-auto px-6 py-5 text-center wrap-anywhere">
          {photo.caption && <p className="mx-auto max-w-3xl text-body-lg">{photo.caption}</p>}
          {event && <p className="mt-1 text-label-lg text-white/75">{event}</p>}
          {review && (
            <div className="mt-2 flex justify-center gap-3">
              <Button variant="destructive" onClick={() => review(photo, false)}>
                Reject
              </Button>
              <Button onClick={() => review(photo, true)}>Approve</Button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function Photos({ initial, filter = "", token, albums, selected, toggle, edit, review }: Props) {
  const [more, setMore] = useState<PhotoPage | null>(null);
  const photos = more ? [...initial.photos, ...more.photos] : initial.photos;
  const next = more ? more.next : initial.next;
  const [index, open] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = token ? "/api/v1/public/gallery/" + token : "/api/v1/gallery";
  async function load() {
    if (!next) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(base + "?" + new URLSearchParams({ after: next, event: filter }));
      if (!response.ok) throw new Error();
      const page: PhotoPage = await response.json();
      setMore({ photos: [...(more?.photos ?? []), ...page.photos], next: page.next });
    } catch {
      setError("Couldn’t load more photos. Try again or refresh this page.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div
        className={
          "grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 " + (photos.length > 3 ? "xl:grid-cols-4" : "")
        }
      >
        {photos.map((p, i) => {
          const album = albums?.find((a) => a.id === p.eventId);
          const checked = selected?.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              aria-label={
                (toggle ? "Select" : "Open") + " photo " + (i + 1) + (p.caption ? " · " + p.caption : "")
              }
              aria-pressed={toggle ? !!checked : undefined}
              onClick={() => (toggle ? toggle(p.id) : open(i))}
              className={
                "focus-ring group relative aspect-[4/5] cursor-pointer overflow-hidden rounded-md bg-warm-surface sm:rounded-lg " +
                (checked ? "ring-3 ring-primary ring-offset-2" : "")
              }
            >
              <Picture src={base + "/" + p.id + "?size=thumb"} alt={p.caption || ""} />
              {(p.caption || album || p.guest) && (
                <span className="pointer-events-none absolute inset-x-0 bottom-0 grid gap-1 bg-linear-to-t from-black/75 to-transparent px-3 pt-12 pb-3 text-left text-white sm:px-4">
                  {p.caption && <span className="line-clamp-2 text-label-lg">{p.caption}</span>}
                  <span className="truncate text-label-md">
                    {[album?.name, p.guest ? "Guest photo" : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
              )}
              {toggle && (
                <span
                  className={
                    "absolute top-3 right-3 grid size-7 place-items-center rounded-full border-2 border-white shadow " +
                    (checked ? "bg-primary text-white" : "bg-black/20")
                  }
                >
                  {checked && <Glyph name="check" />}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {index !== null && photos[index] && (
        <Viewer
          {...{ photos, index, base, albums, move: open, close: () => open(null) }}
          edit={
            edit
              ? (p) => {
                  open(null);
                  edit(p);
                }
              : undefined
          }
          review={
            review
              ? (p, ok) => {
                  open(null);
                  review(p, ok);
                }
              : undefined
          }
        />
      )}
      <Feedback error={error} />
      {next && (
        <Button className="mx-auto" variant="secondary" disabled={busy} onClick={load}>
          {busy ? "Loading…" : "Load more photos"}
        </Button>
      )}
    </>
  );
}
