import Image from "next/image";
import { useState } from "react";
import { inputClass } from "@/features/weddings/shared";
import type { Album } from "@/lib/gallery";
import hands from "@/features/guests/assets/wedding-hands.webp";
import couple from "@/features/marketing/assets/wedding-couple.webp";

const paths = {
  upload: "M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5",
  plus: "M12 5v14M5 12h14",
  lock: "M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1Zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2",
  share:
    "M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm12-7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 11l6-4M9 13l6 4",
  close: "M6 6l12 12M6 18 18 6",
  check: "m5 12 4 4L19 6",
  select: "M4 4h16v16H4z M8 12l3 3 5-6",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  zoom: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16l6 6M6 10h8M10 6v8",
  shrink: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16l6 6M6 10h8",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  edit: "m4 16 13-13 4 4-13 13-5 1z M14 6l4 4",
  link: "M10 14l4-4m-4-3 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3",
  download: "M12 3v13m5-5-5 5-5-5M4 16v5h16v-5",
};
export function Glyph({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function AlbumField({
  albums,
  value,
  change,
  disabled = false,
  empty = "No celebration",
}: {
  albums: Album[];
  value: string;
  change: (s: string) => void;
  disabled?: boolean;
  empty?: string;
}) {
  return (
    <label className="grid gap-1 text-label-lg">
      Celebration
      <select
        className={inputClass}
        disabled={disabled}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">{empty}</option>
        {albums
          .filter((a) => !a.archived || value === a.id)
          .map((a) => (
            <option key={a.id} value={a.id} disabled={a.archived}>
              {a.name}
              {a.archived ? " (archived)" : ""}
            </option>
          ))}
      </select>
    </label>
  );
}
export function Prints() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-48 w-60 shrink-0 sm:h-56 sm:w-72">
      <div className="absolute top-[8%] left-[4%] h-[82%] w-[54%] -rotate-12 bg-white p-2 pb-6 shadow-[0_7px_20px_#5c41232b]">
        <Image src={hands} alt="" sizes="160px" className="size-full object-cover" />
      </div>
      <div className="absolute right-[3%] bottom-[4%] h-[85%] w-[60%] rotate-[9deg] bg-white p-2 pb-6 shadow-[0_7px_22px_#5c412330]">
        <Image src={couple} alt="" sizes="180px" className="size-full object-cover" />
        <span className="absolute -top-2 left-1/4 h-6 w-1/2 -rotate-6 bg-[#e3c88bbf]" />
      </div>
    </div>
  );
}
export function Picture({ src, alt, large = false }: { src: string; alt: string; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  if (failed)
    return (
      <span
        className="absolute inset-0 grid place-items-center bg-warm-surface p-3 text-center text-label-lg text-on-surface"
        onClick={(e) => {
          e.stopPropagation();
          setRetry((n) => n + 1);
          setFailed(false);
        }}
      >
        Photo unavailable · Retry
      </span>
    );
  return (
    <Image
      unoptimized
      fill
      referrerPolicy="no-referrer"
      loading={large ? "eager" : "lazy"}
      alt={alt}
      src={src + (retry ? "&retry=" + retry : "")}
      onError={() => setFailed(true)}
      className={
        large
          ? "object-contain"
          : "object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
      }
    />
  );
}
