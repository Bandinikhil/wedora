export default function Loading() {
  return (
    <div role="status" className="mx-auto grid max-w-content gap-6 p-6 motion-safe:animate-pulse">
      <span className="sr-only">Opening your workspace…</span>
      <div className="h-10 w-1/3 rounded-md bg-sage-tint" />
      <div className="h-48 rounded-lg bg-warm-surface" />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="h-56 rounded-lg bg-warm-surface" />
        <div className="h-56 rounded-lg bg-warm-surface" />
      </div>
    </div>
  );
}
