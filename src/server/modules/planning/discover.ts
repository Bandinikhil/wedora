import "server-only";
import { z } from "zod";
import type { Identity } from "@/server/auth/service";
import { Problem } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { authorize } from "../members/service";

const results = z.object({
  places: z
    .array(
      z.object({
        id: z.string(),
        displayName: z.object({ text: z.string() }),
        formattedAddress: z.string().optional(),
        googleMapsUri: z.url({ protocol: /^https$/ }),
        nationalPhoneNumber: z.string().optional(),
        websiteUri: z
          .url({ protocol: /^https?$/ })
          .optional()
          .catch(undefined),
        attributions: z
          .array(
            z.object({
              provider: z.string(),
              providerUri: z
                .url({ protocol: /^https?$/ })
                .optional()
                .catch(undefined),
            }),
          )
          .optional(),
      }),
    )
    .default([]),
});
export async function discover(user: Identity, body: unknown) {
  const { wedding_id, role } = await authorize(user);
  if (role === "member") throw new Problem(403, "DENIED", "Only planners can search for vendors.");
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) throw new Problem(503, "MAPS", "Search Google Maps using the link below.");
  const { query, location } = z
    .strictObject({ query: z.string().trim().min(2).max(100), location: z.string().trim().min(2).max(120) })
    .parse(body);
  const now = new Date();
  const limit = await (
    await workspace()
  ).weddings.updateOne(
    { _id: wedding_id, "place_attempts.9": { $not: { $gt: new Date(now.getTime() - 60000) } } },
    { $push: { place_attempts: { $each: [now], $position: 0, $slice: 10 } } },
  );
  if (!limit.matchedCount) throw new Problem(429, "LIMIT", "Please wait a minute before searching again.");
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.nationalPhoneNumber,places.websiteUri,places.attributions",
    },
    body: JSON.stringify({ textQuery: query + " in " + location, pageSize: 8 }),
  });
  if (!response.ok) throw new Problem(502, "MAPS", "Places search is unavailable. Try opening Google Maps.");
  return results.parse(await response.json()).places;
}
