"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { heading, panel } from "@/features/weddings/shared";
import type { PhotoPage } from "@/lib/gallery";
import { Photos } from "./photos";
import { Upload } from "./upload";
import { Glyph } from "./parts";
import { Logo } from "@/features/brand/logo";

export function GuestGallery({
  name,
  event,
  initial,
  token,
}: {
  name: string;
  event: string;
  initial: PhotoPage | null;
  token: string;
}) {
  const [saved, receipt] = useState(0);
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-7">
      <div className="flex justify-center">
        <Logo small />
      </div>
      <header className="space-y-2 text-center">
        <p className="text-label-md font-semibold tracking-widest text-primary uppercase">
          {event || "Wedding"} · {initial ? "Shared photos" : "Guest photos"}
        </p>
        <h1 className={heading}>{name}</h1>
      </header>
      {initial ? (
        initial.photos.length ? (
          <Photos {...{ initial, token }} />
        ) : (
          <p className="text-center">No photos are shared here right now.</p>
        )
      ) : (
        <section className={panel + " mx-auto grid w-full max-w-xl gap-4 p-5 sm:p-7"}>
          {saved ? (
            <div role="status" className="grid justify-items-center gap-3 text-center">
              <Glyph name="check" size={32} />
              <h2 className="font-display text-headline-lg">Thank you!</h2>
              <p>{saved === 1 ? "Your photo is" : saved + " photos are"} waiting for the family to review.</p>
              <Button variant="secondary" onClick={() => receipt(0)}>
                Add more photos
              </Button>
            </div>
          ) : (
            <>
              <h2 className="font-display text-headline-lg">Share your favourite moments</h2>
              <p className="text-on-surface-muted">
                The family will review your photos before adding them to their private gallery.
              </p>
              <Upload token={token} done={receipt} />
            </>
          )}
        </section>
      )}
    </main>
  );
}
