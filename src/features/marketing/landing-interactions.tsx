"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { LandingIcon } from "./landing-icon";

const accessDialogId = "wedding-access";

type AccessButtonProps = {
  children: ReactNode;
  className?: string;
  appearance?: "primary" | "text";
};

export function AccessButton({
  children,
  className,
  appearance = "primary",
}: AccessButtonProps) {
  function openDialog(event: MouseEvent<HTMLButtonElement>) {
    const dialog = document.getElementById(accessDialogId);
    if (dialog instanceof HTMLDialogElement && !dialog.open) {
      event.currentTarget.focus();
      dialog.showModal();
    }
  }

  const trigger = {
    "aria-haspopup": "dialog",
    "aria-controls": accessDialogId,
    onClick: openDialog,
  } as const;

  if (appearance === "text") {
    return (
      <button
        {...trigger}
        type="button"
        className={`focus-ring transition-state min-h-control cursor-pointer rounded-control text-label-lg hover:text-primary ${className ?? ""}`}
      >
        {children}
      </button>
    );
  }

  return <Button {...trigger} className={className}>{children}</Button>;
}

export function MobileNavigation({
  links,
}: {
  links: ReadonlyArray<{ href: string; label: string }>;
}) {
  const [expanded, setExpanded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="lg:hidden"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          setExpanded(false);
          trigger.current?.focus();
        }
      }}
    >
      <IconButton
        ref={trigger}
        aria-label={expanded ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={expanded}
        aria-controls="mobile-navigation"
        onClick={() => setExpanded(!expanded)}
      >
        <LandingIcon name={expanded ? "close" : "menu"} className="text-xl" />
      </IconButton>
      <nav
        id="mobile-navigation"
        aria-label="Mobile navigation"
        hidden={!expanded}
        className="absolute inset-x-0 top-full border-y border-outline bg-warm-surface px-gutter-md py-3 shadow-card"
      >
        <ul>
          {links.map(({ href, label }) => (
            <li key={href}>
              <a
                href={href}
                onClick={() => setExpanded(false)}
                className="focus-ring transition-state flex min-h-control items-center rounded-control px-2 text-label-lg hover:bg-sage-tint"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function AccessDialog() {
  return (
    <dialog
      id={accessDialogId}
      aria-labelledby="wedding-access-title"
      aria-describedby="wedding-access-description"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-outline bg-surface p-gutter-lg text-on-surface shadow-card backdrop:bg-on-surface/35"
    >
      <h2 id="wedding-access-title" className="font-display text-headline-lg">
        Wedding workspace access
      </h2>
      <p id="wedding-access-description" className="mt-2 text-body-md text-on-surface-muted">
        Sign-in and wedding setup are coming. The sample workspace shows what you
        can plan together in Wedora.
      </p>
      <form method="dialog" className="mt-5 flex justify-end">
        <Button variant="secondary" type="submit">Close</Button>
      </form>
    </dialog>
  );
}
