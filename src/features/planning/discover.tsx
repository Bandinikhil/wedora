import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { heading, Feedback } from "@/features/weddings/shared";
import type { discover } from "@/server/modules/planning/discover";
import { box, link, maps, type Context, type Draft } from "./common";

export function Discovery({ ctx, edit }: { ctx: Context; edit: (d: Draft) => void }) {
  const [query, setQuery] = useState("Wedding photographers");
  const [location, setLocation] = useState(ctx.wedding.city);
  const [places, setPlaces] = useState<Awaited<ReturnType<typeof discover>>>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const url = maps(query + " in " + location);
  return (
    <>
      <Link className={link} href="/vendors">
        ← All vendors
      </Link>
      <h1 className={heading}>Discover vendors</h1>
      <form
        className={box + " space-y-4"}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ctx.places) {
            window.open(url, "_blank", "noopener,noreferrer");
            return;
          }
          setPending(true);
          setError("");
          setPlaces(undefined);
          try {
            const response = await fetch("/api/v1/vendors/search", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ query, location }),
            });
            const data = await response.json();
            if (response.ok) setPlaces(data);
            else setError(data.error.message);
          } catch {
            setError("Couldn’t reach Google Maps.");
          } finally {
            setPending(false);
          }
        }}
      >
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Input
            label="Service or business"
            required
            minLength={2}
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Input
            label="City or area"
            required
            minLength={2}
            maxLength={120}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <Button type="submit" disabled={pending}>
            {pending ? "Searching…" : ctx.places ? "Search" : "Search Google Maps ↗"}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            "Caterers",
            "Florists",
            "Mehndi artists",
            "Makeup artists",
            "Banquet halls",
            "Tent houses",
            "Wedding DJs",
            "Hotels",
            "Transport",
          ].map((c) => (
            <button
              key={c}
              type="button"
              className="focus-ring min-h-10 cursor-pointer rounded-full bg-warm-surface px-3 text-body-sm hover:bg-sage-tint"
              onClick={() => setQuery(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <Feedback error={error} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {ctx.places ? (
            <a className={link} target="_blank" rel="noreferrer" href={url}>
              Open Google Maps ↗
            </a>
          ) : (
            <p>Search in a new tab, then add the vendor’s details here.</p>
          )}
          <Button variant="secondary" onClick={() => edit({ kind: "vendors" })}>
            Add vendor manually
          </Button>
        </div>
      </form>
      {places && (
        <section className={box}>
          <h2 className="whitespace-nowrap font-medium">Google Maps</h2>
          {places.length === 0 && <p>No results. Try another area or service.</p>}
          {places.map((p) => (
            <article
              key={p.id}
              className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-outline pt-4"
            >
              <div>
                <h3 className="text-title-md">{p.displayName.text}</h3>
                <p>{p.formattedAddress}</p>
                <p>{p.nationalPhoneNumber}</p>
                <div className="flex flex-wrap gap-3">
                  <a className={link} target="_blank" rel="noreferrer" href={p.googleMapsUri}>
                    View on map ↗
                  </a>
                  {p.websiteUri && (
                    <a className={link} target="_blank" rel="noreferrer" href={p.websiteUri}>
                      Website ↗
                    </a>
                  )}
                  {p.attributions?.map((a) => (
                    <a key={a.provider} href={a.providerUri}>
                      {a.provider}
                    </a>
                  ))}
                </div>
              </div>
              <Button onClick={() => edit({ kind: "vendors", placeId: p.id })}>Add with map link</Button>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
