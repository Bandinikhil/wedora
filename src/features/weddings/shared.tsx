import localFont from "next/font/local";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Role } from "@/lib/wedding";

const symbols = localFont({
  src: "./assets/material-symbols.ttf",
  display: "block",
  adjustFontFallback: false,
});
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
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
    <Link href="/dashboard" className="focus-ring inline-flex shrink-0 items-center gap-2 font-display">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-control bg-primary text-headline-sm text-white"
      >
        W
      </span>
      <span className={"text-headline-md " + (small ? "" : "md:text-headline-lg")}>Wedora</span>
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
