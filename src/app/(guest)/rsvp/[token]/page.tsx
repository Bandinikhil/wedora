import { connection } from "next/server";
import { PublicRsvp } from "@/features/guests/public";
import { openLink } from "@/server/modules/guests/links";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/rsvp/[token]">) {
  await connection();
  const { token } = await params;
  const invitation = await openLink(token);
  if (invitation) return <PublicRsvp key={token} token={token} invitation={invitation} />;
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10 wrap-anywhere">
      <section className="rounded-lg border border-outline bg-surface p-6 text-center">
        <h1 className="font-display text-headline-lg">This RSVP link is unavailable</h1>
        <p className="mt-3">Please ask the family for a new link.</p>
      </section>
    </main>
  );
}
