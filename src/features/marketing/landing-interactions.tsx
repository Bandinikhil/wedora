"use client";

import { useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { LandingIcon } from "./landing-icon";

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
