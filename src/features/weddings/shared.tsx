import localFont from "next/font/local";
import Link from "next/link";
import { Logo } from "@/features/brand/logo";
import type { ReactNode } from "react";
import type { Role } from "@/lib/wedding";

const symbols = localFont({
  src: "./assets/material-symbols.ttf",
  display: "block",
  adjustFontFallback: false,
});
// Additional outlines for icons outside the bundled Material Symbols subset.
const paths: Record<string, string> = {
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  folder: "M2 5h8l2 2h10v12H2z",
  photo_library: "M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M16 7h.1",
  language: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M2 12h20 M12 2q-8 10 0 20 8-10 0-20",
  archive: "M3 4h18v4H3z M5 8v12h14V8 M12 10v7m-3-3 3 3 3-3",
  restore: "M4 5v5h5 M4 10a8 8 0 1 1 1 7 M12 8v5l3 2",
  grid_view: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  timeline: "M4 4h16v6H4z M4 14h16v6H4z",
  edit: "M4 16 17 3l4 4-13 13-5 1z M14 6l4 4",
  more_vert: "M12 5h.1 M12 12h.1 M12 19h.1",
  arrow_back: "M20 12H4m7-7-7 7 7 7",
  temple: "M3 21h18 M5 21V12h14v9 M3 12h18l-9-7z M12 2v3 M10 21v-6h4v6",
  diamond: "M3 9l4-5h10l4 5-9 11z M3 9h18 M9 9l3 11 3-11-3-5z",
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  if (Object.hasOwn(paths, name))
    return (
      <svg
        aria-hidden="true"
        className="inline-block shrink-0"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={name === "more_vert" ? 3.5 : 1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[name]} />
      </svg>
    );
  return (
    <span
      aria-hidden="true"
      style={{ fontSize: size }}
      className={
        symbols.className +
        " inline-block size-[1em] shrink-0 overflow-hidden align-middle leading-none font-normal whitespace-nowrap normal-case tracking-normal [font-feature-settings:'liga']"
      }
    >
      {name}
    </span>
  );
}
export function Brand({ small = false }: { small?: boolean }) {
  return (
    <Link href="/dashboard" className="focus-ring inline-flex shrink-0 rounded-control">
      <Logo small={small} />
    </Link>
  );
}
export function Top({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-outline">
      <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-4 py-3 md:px-6 md:py-4">
        <Brand />
        <div className="min-w-0 wrap-anywhere text-right text-label-md text-on-surface-muted md:text-body-sm">
          {children}
        </div>
      </div>
    </header>
  );
}
export function Avatar({ name, index = 0 }: { name: string; index?: number }) {
  return (
    <span
      aria-hidden="true"
      className={
        "inline-grid size-9 shrink-0 place-items-center rounded-full text-label-md uppercase " +
        (index < 0
          ? "bg-warning-container text-warning"
          : ["bg-sage-tint", "bg-rose-tint", "bg-lavender-mist"][index % 3])
      }
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => Array.from(n)[0])
        .join("")}
    </span>
  );
}
export function Badge({ role }: { role: Role }) {
  return (
    <span
      className={
        "inline-block rounded-full px-2.5 py-0.5 text-label-md capitalize " +
        (role === "admin" ? "bg-champagne" : role === "manager" ? "bg-sage-tint" : "bg-warm-surface")
      }
    >
      {role}
    </span>
  );
}
export function Feedback({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="my-3 rounded-control bg-error-container p-3 text-body-sm text-error">
      {error}
    </p>
  ) : null;
}
export const panel = "rounded-lg border border-outline bg-surface";
export const inputClass =
  "focus-ring min-h-control w-full min-w-0 rounded-control border border-outline bg-canvas px-3.5 py-2 text-body-md disabled:opacity-60";
export const heading = "font-display text-display-md-mobile md:text-display-md";
export const secondary = "!border-outline";
