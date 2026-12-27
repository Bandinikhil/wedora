"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SignOutButton } from "@/features/auth/sign-out-button";
import type { Profile, Role } from "@/lib/wedding";
import { Avatar, Icon, panel } from "./shared";

export function Account({
  profile,
  role,
  sidebar = false,
}: {
  profile: Profile;
  role?: Role;
  sidebar?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const first = profile.name.split(/\s+/)[0];
  return (
    <div
      ref={wrapper}
      className="relative text-left text-on-surface"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-label={role ? first : undefined}
        onClick={() => setOpen(!open)}
        className={
          "focus-ring flex min-h-control cursor-pointer items-center gap-2 rounded-control border border-outline px-3 text-label-lg hover:bg-warm-surface [&>span:first-child]:size-7 " +
          (sidebar ? "w-full !border-transparent !px-1 text-left" : role ? "bg-canvas" : "bg-surface")
        }
        aria-expanded={open}
      >
        <Avatar name={role ? profile.name : first} />
        {sidebar ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate">{profile.name}</span>
            <span className="block text-label-md text-on-surface-muted capitalize">{role}</span>
          </span>
        ) : (
          <span className={"max-w-20 truncate " + (role ? "max-[420px]:hidden" : "")}>{first}</span>
        )}
        <Icon name="expand_more" />
      </button>
      {open && (
        <div
          className={
            panel +
            " absolute z-40 flex " +
            (sidebar ? "bottom-full left-0 mb-2 w-full" : "top-full right-0 mt-2 w-64") +
            " max-w-[90vw] flex-col p-4 text-label-lg wrap-anywhere shadow-lg"
          }
        >
          <strong>
            {profile.name} <span className="capitalize">{role}</span>
          </strong>
          <p className="mb-2 border-b border-outline pb-3 text-body-sm text-on-surface-muted">
            {profile.email}
          </p>
          {role && (
            <>
              <Link onClick={() => setOpen(false)} className="focus-ring py-2.5" href="/dashboard">
                Overview
              </Link>
              <Link onClick={() => setOpen(false)} className="focus-ring py-2.5" href="/events">
                Celebrations
              </Link>
              <Link onClick={() => setOpen(false)} className="focus-ring py-2.5" href="/settings/members">
                Family &amp; members
              </Link>
              {role === "admin" && (
                <Link onClick={() => setOpen(false)} className="focus-ring py-2.5" href="/dashboard?edit=1">
                  Edit wedding details
                </Link>
              )}
            </>
          )}
          <SignOutButton plain />
        </div>
      )}
    </div>
  );
}
