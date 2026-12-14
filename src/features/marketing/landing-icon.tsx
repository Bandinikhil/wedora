import localFont from "next/font/local";

const symbols = localFont({
  src: "./assets/material-symbols.woff2",
  display: "block",
  adjustFontFallback: false,
  preload: false,
});

export type LandingIconName =
  | "account_balance_wallet"
  | "arrow_forward"
  | "checklist"
  | "close"
  | "dashboard"
  | "event"
  | "group"
  | "language"
  | "menu"
  | "verified_user";

export function LandingIcon({
  name,
  className,
}: {
  name: LandingIconName;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${symbols.className} inline-block size-[1em] shrink-0 overflow-hidden leading-none font-normal whitespace-nowrap [font-feature-settings:'liga'] ${className ?? ""}`}
    >
      {name}
    </span>
  );
}
