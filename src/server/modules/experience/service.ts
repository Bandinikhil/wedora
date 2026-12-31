import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { type ClientSession, type ObjectId } from "mongodb";
import { publication, selectEvents, type Publication, type GuestEvent } from "@/lib/experience";
import { bySchedule, weddingClock } from "@/lib/wedding";
import { appOrigin, type Identity } from "@/server/auth/service";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace, type Store } from "@/server/db/workspace";
import { authorize, type ActiveMember } from "../members/service";
import { scheduleItem } from "../events/service";

const token = (nonce: string) =>
  createHmac("sha256", process.env.AUTH_SECRET!)
    .update("vivahly:invitation:" + nonce)
    .digest("base64url");
const digest = (value: string) =>
  createHash("sha256")
    .update("invitation:" + value)
    .digest("hex");

async function schedule(
  db: Store,
  wedding_id: ObjectId,
  ids?: string[],
  session?: ClientSession,
): Promise<GuestEvent[]> {
  const events = await db.events
    .find(
      { wedding_id, status: "active", ...(ids && { _id: { $in: ids.map(objectId) } }) },
      {
        session,
        projection: {
          name: 1,
          date: 1,
          time: 1,
          end_time: 1,
          venue: 1,
          dress_code: 1,
          stream_url: 1,
          stream_state: 1,
        },
      },
    )
    .toArray();
  return events
    .map((e) => ({
      ...scheduleItem(e),
      address: e.venue.address ?? "",
      mapsLink: e.venue.maps_link ?? "",
      dressCode: e.dress_code ?? "",
      streamUrl: e.stream_url ?? "",
      streamState: e.stream_state ?? "Upcoming",
    }))
    .sort(bySchedule);
}
export async function studio({ wedding_id }: ActiveMember) {
  const db = await workspace();
  const [w, events] = await Promise.all([
    db.weddings.findOne({ _id: wedding_id, status: "active" }),
    schedule(db, wedding_id),
  ]);
  if (!w) throw missing();
  const saved: Publication = w.invitation ?? {
    theme: "Marigold",
    family: "",
    message: "Together with our families, we invite you to celebrate our wedding.",
    eventIds: events.map((e) => e.id),
    venues: false,
    streams: false,
    dressCode: false,
    version: 0,
    published: false,
  };
  const settings = { ...saved, eventIds: saved.eventIds.filter((id) => events.some((e) => e.id === id)) };
  const url =
    settings.published && w.invite_nonce ? appOrigin() + "/invitation/" + token(w.invite_nonce) : "";
  return { events, settings, url, initial: weddingClock() };
}
export async function savePublication(user: Identity, id: string, body: unknown) {
  const { wedding_id } = await authorize(user, id, true);
  const input = publication.parse(body);
  const db = await workspace();
  const current = await db.weddings.findOne({ _id: wedding_id, status: "active" });
  if (!current) throw missing();
  const version = input.version + 1;
  const conflict = () => new Problem(409, "CHANGED", "This design changed. Refresh before saving.");
  if ((current.invitation?.version ?? 0) !== input.version) throw conflict();
  // An event archived while the editor was open must not prevent revocation.
  const unpublishing = current.invitation?.published && !input.published;
  const events = await db.events
    .find({ wedding_id, _id: { $in: input.eventIds.map(objectId) } }, { projection: { status: 1 } })
    .toArray();
  const active = new Set(events.filter((e) => e.status === "active").map((e) => e._id.toHexString()));
  if (events.length !== input.eventIds.length || (!unpublishing && active.size !== events.length))
    throw new Problem(400, "EVENTS", "Choose active celebrations from your wedding.");
  const settings = { ...input, eventIds: input.eventIds.filter((id) => active.has(id)), version };
  const nonce = current.invite_nonce ?? randomBytes(32).toString("hex");
  const result = await db.weddings.updateOne(
    { _id: wedding_id, status: "active", "invitation.version": input.version || { $exists: false } },
    {
      $set: {
        updated_at: new Date(),
        invitation: settings,
        ...(settings.published && { invite_nonce: nonce, invite_digest: digest(token(nonce)) }),
      },
      ...(!settings.published && { $unset: { invite_nonce: "", invite_digest: "" } }),
    },
  );
  if (!result.matchedCount) throw conflict();
  return { version, message: input.published ? "Published." : "Saved privately." };
}
export async function publicView(value: string) {
  if (!/^[a-zA-Z0-9_-]{43}$/.test(value)) return null;
  const db = await workspace();
  return db.client.withSession({ snapshot: true }, async (session) => {
    const w = await db.weddings.findOne(
      {
        status: "active",
        invite_digest: digest(value),
        "invitation.published": true,
      },
      { session, projection: { couple: 1, city: 1, wedding_date: 1, invitation: 1 } },
    );
    const settings = w?.invitation;
    if (!w || !settings?.published) return null;
    const { theme, message, family } = settings;
    return {
      design: { theme, message, family },
      couple: {
        bride: w.couple.partner1_name,
        groom: w.couple.partner2_name,
        date: w.wedding_date?.toISOString().slice(0, 10) ?? null,
        city: w.city,
      },
      events: selectEvents(await schedule(db, w._id, settings.eventIds, session), settings),
      initial: weddingClock(),
    };
  });
}
