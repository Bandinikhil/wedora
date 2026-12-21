"use client";
import { Button } from "@/components/ui/button";
export default function Retry({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="mb-5 font-display text-headline-lg">We couldn’t open your workspace.</h1>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
