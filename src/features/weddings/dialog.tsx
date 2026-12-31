"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./shared";

export function Dialog({
  title,
  description,
  children,
  close,
  pending = false,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  close: () => void;
  pending?: boolean;
  wide?: boolean | "large";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) close();
      }}
      onClick={(e) => {
        if (!pending && e.target === e.currentTarget) close();
      }}
      className={
        "fixed inset-0 m-auto mb-0 max-h-[95dvh] w-full max-w-none rounded-t-xl border border-outline bg-white text-on-surface backdrop:bg-on-surface/40 sm:m-auto sm:rounded-lg " +
        (wide
          ? "max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none " +
            (wide === "large" ? "sm:max-w-[960px]" : "sm:max-w-[640px]")
          : "sm:max-w-[480px]")
      }
    >
      <div
        className={
          "p-5 wrap-anywhere sm:p-6 " +
          (wide ? "flex h-[min(95dvh,900px)] flex-col max-sm:h-dvh [@media(max-height:31rem)]:!h-auto" : "")
        }
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-outline sm:hidden" />
        <div className="mb-4 flex items-start justify-between gap-5 border-b border-outline pb-3">
          <div>
            <h2 id="dialog-title" className="font-display text-headline-lg">
              {title}
            </h2>
            {description && <p className="mt-1 text-body-sm text-on-surface-muted">{description}</p>}
          </div>
          <button
            type="button"
            disabled={pending}
            aria-label="Close"
            className="focus-ring grid size-11 shrink-0 cursor-pointer place-items-center rounded-control border border-outline bg-canvas hover:bg-warm-surface"
            onClick={close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
