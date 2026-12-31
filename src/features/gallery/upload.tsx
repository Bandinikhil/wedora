"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { batchSize, imageTypes, maxPhotoBytes, type Album } from "@/lib/gallery";
import { Feedback } from "@/features/weddings/shared";
import { AlbumField, Glyph } from "./parts";

type Item = {
  file: File;
  key: string;
  src: string;
  progress: number;
  state: "waiting" | "sending" | "saved" | "failed" | "invalid";
  error?: string;
};
function validate(file: File) {
  if (!imageTypes.some((t) => t === file.type))
    return /\.heic$/i.test(file.name)
      ? "Convert this HEIC photo to JPEG first."
      : "Choose JPEG, PNG or WebP.";
  if (file.size > maxPhotoBytes || !file.size) return "Choose a photo up to 15 MB.";
}
function send(item: Item, path: string, xhr: XMLHttpRequest, progress: (n: number) => void) {
  return new Promise<string>((resolve) => {
    xhr.open("PUT", path);
    xhr.timeout = 120000;
    xhr.setRequestHeader("Idempotency-Key", item.key);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.floor((90 * e.loaded) / e.total));
    };
    xhr.responseType = "json";
    xhr.onload = () =>
      resolve(xhr.status === 201 ? "" : xhr.response?.error?.message || "Couldn’t save this photo.");
    xhr.onerror = xhr.ontimeout = () => resolve("Connection lost. Please retry.");
    xhr.onabort = () => resolve("Upload stopped.");
    xhr.send(item.file);
  });
}

type Props = {
  albums?: Album[];
  initial?: string;
  token?: string;
  busy?: (value: boolean) => void;
  done: (count: number, event: string) => void;
};
export function Upload({ albums, initial = "", token, busy, done }: Props) {
  const [items, set] = useState<Item[]>([]);
  const [album, choose] = useState(initial);
  const [active, setActive] = useState(false);
  const [drag, hover] = useState(false);
  const [error, warn] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef(new Set<string>());
  const requests = useRef(new Set<XMLHttpRequest>());
  const stop = useRef(false);
  useEffect(() => {
    const all = urls.current,
      xhrs = requests.current;
    const leave = (e: BeforeUnloadEvent) => {
      if (xhrs.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    return () => {
      stop.current = true;
      xhrs.forEach((r) => r.abort());
      all.forEach((url) => URL.revokeObjectURL(url));
      window.removeEventListener("beforeunload", leave);
    };
  }, []);
  function add(files: FileList | null) {
    if (!files || active) return;
    const incoming = Array.from(files);
    const room = batchSize - items.length;
    warn(incoming.length > room ? "You can add 20 photos at once. Upload this batch first." : "");
    const next = incoming.slice(0, room).map((file): Item => {
      const error = validate(file);
      const src = error ? "" : URL.createObjectURL(file);
      if (src) urls.current.add(src);
      return {
        file,
        src,
        key: crypto.randomUUID(),
        state: error ? "invalid" : "waiting",
        progress: 0,
        error,
      };
    });
    set([...items, ...next]);
  }
  const waiting = items.filter((i) => i.state === "waiting" || i.state === "failed");
  const saved = items.filter((i) => i.state === "saved").length;
  function remove(item: Item) {
    URL.revokeObjectURL(item.src);
    urls.current.delete(item.src);
    set(items.filter((i) => i !== item));
    warn("");
  }
  async function start() {
    const queue = [...waiting];
    const path = token
      ? "/api/v1/public/photo-upload/" + token
      : "/api/v1/gallery" + (album ? "?event=" + album : "");
    setActive(true);
    busy?.(true);
    warn("");
    stop.current = false;
    const patch = (item: Item, values: Partial<Item>) =>
      set((prev) => prev.map((i) => (i.key === item.key ? { ...i, ...values } : i)));
    async function worker() {
      while (!stop.current) {
        const item = queue.shift();
        if (!item) return;
        const xhr = new XMLHttpRequest();
        requests.current.add(xhr);
        patch(item, { state: "sending", progress: 0, error: "" });
        const error = await send(item, path, xhr, (n) => patch(item, { progress: n })).catch(
          () => "Couldn’t send the file.",
        );
        requests.current.delete(xhr);
        patch(item, { state: error ? "failed" : "saved", progress: error ? 0 : 100, error });
      }
    }
    await Promise.all(Array.from({ length: 3 }, worker));
    setActive(false);
    busy?.(false);
  }
  const count = waiting.length;
  return (
    <div className="flex min-h-0 flex-col gap-4">
      {albums && (
        <AlbumField
          albums={albums}
          value={album}
          change={choose}
          disabled={active || items.some((i) => i.state === "saved" || i.state === "failed")}
        />
      )}
      <input
        type="file"
        className="hidden"
        aria-label="Choose photo files"
        ref={input}
        multiple
        accept={imageTypes.join(",")}
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      {items.length < batchSize && !active && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            hover(true);
          }}
          onDragLeave={() => hover(false)}
          onDrop={(e) => {
            e.preventDefault();
            hover(false);
            add(e.dataTransfer.files);
          }}
          className={
            "focus-ring flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-primary px-3 text-primary hover:bg-sage-tint " +
            (drag ? "bg-sage-tint " : "bg-canvas ") +
            (items.length ? "py-3" : "flex-col py-8")
          }
        >
          <Glyph name={items.length ? "plus" : "upload"} size={items.length ? 18 : 30} />
          <span className="font-medium">
            {items.length ? "Choose more photos" : "Choose photos or drop them here"}
          </span>
          {!items.length && (
            <span className="text-body-sm text-on-surface-muted">
              Up to 20 JPEG, PNG or WebP files · 15 MB each
            </span>
          )}
        </button>
      )}
      <Feedback error={error} />
      {items.length > 0 && (
        <ul className="min-h-0 space-y-2 overflow-y-auto overscroll-contain pr-1 sm:max-h-[37dvh]">
          {items.map((i) => (
            <li key={i.key} className="flex items-center gap-3 rounded-md bg-canvas p-2">
              {i.src && (
                <Image
                  unoptimized
                  alt=""
                  src={i.src}
                  width={52}
                  height={52}
                  className="size-13 rounded-control object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-label-lg">{i.file.name}</p>
                <span className={"text-label-md " + (i.error ? "text-error" : "text-primary")}>
                  {i.error ||
                    (i.state === "sending"
                      ? i.progress === 90
                        ? "Preparing previews…"
                        : i.progress + "%"
                      : i.state === "saved"
                        ? "Uploaded"
                        : (i.file.size / 1000000).toFixed(2) + " MB")}
                </span>
                {i.state === "sending" && (
                  <progress
                    aria-label={i.file.name}
                    value={i.progress}
                    max={100}
                    className="block h-1 w-full accent-primary"
                  />
                )}
              </div>
              {i.state === "saved" ? (
                <Glyph name="check" />
              ) : (
                !active && (
                  <IconButton variant="ghost" aria-label={"Remove " + i.file.name} onClick={() => remove(i)}>
                    <Glyph name="close" />
                  </IconButton>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-body-sm text-on-surface-muted">
          {active || saved
            ? saved + " of " + items.length + " uploaded"
            : items.length
              ? items.length + " selected"
              : ""}
        </span>
        {active ? (
          <Button
            variant="secondary"
            onClick={() => {
              stop.current = true;
              requests.current.forEach((x) => x.abort());
            }}
          >
            Stop uploads
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {saved > 0 && (
              <Button variant={count ? "secondary" : "primary"} onClick={() => done(saved, album)}>
                Done
              </Button>
            )}
            {!!count && (
              <Button onClick={start}>
                <Glyph name="upload" />
                {waiting.some((i) => i.state === "failed") ? "Retry" : "Upload"} {count}{" "}
                {count === 1 ? "photo" : "photos"}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
