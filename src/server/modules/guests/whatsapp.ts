import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { invitationName } from "@/lib/guests";
import { bySchedule, formatDate, isCompleted, weddingClock } from "@/lib/wedding";
import { messageKinds, reminderDue, whatsappPhone } from "@/lib/whatsapp";
import type { Identity } from "@/server/auth/service";
import { missing, objectId, Problem } from "@/server/common/errors";
import { scheduleItem } from "../events/service";
import { changed, editor } from "./service";
import { invitationUrl, linkHash } from "./links";
import { version } from "./validation";

const schema = z.strictObject({
  kind: z.enum(messageKinds),
  action: z.enum(["prepare", "open", "confirm"]),
  proof: z.string().length(43).optional(),
  version,
  previous: z.iso.datetime().nullable(),
  weddingDate: z.iso.date().nullable(),
});

function sign(purpose: string, data: unknown) {
  return createHmac("sha256", process.env.AUTH_SECRET!)
    .update("vivahly:whatsapp:" + purpose + ":" + JSON.stringify(data))
    .digest("base64url");
}

export async function whatsapp(user: Identity, id: string, body: unknown) {
  const { wedding_id, write } = await editor(user);
  const _id = objectId(id);
  const input = schema.parse(body);
  const { kind } = input;
  return write(async (db, session) => {
    const guest = await db.guests.findOne({ wedding_id, _id }, { session });
    if (!guest) throw missing();
    const now = new Date();
    const active = guest.rsvp && guest.rsvp.expires_at > now ? guest.rsvp : undefined;
    // Only the original first prepare may retry against the version it just created.
    const preparation = sign("prepare", [user.id, wedding_id, _id, input]);
    const replay =
      input.action === "prepare" &&
      guest.version === input.version + 1 &&
      active?.preparation === preparation;
    if (input.action !== "confirm" && !replay && guest.version !== input.version) throw changed();
    if ((guest.shared?.[kind] ?? null) !== (replay ? null : input.previous))
      throw new Problem(409, "SHARED", "Another planner marked this message sent. Refresh the guest list.");
    const phone = whatsappPhone(guest.phone);
    if (!phone) throw new Problem(400, "PHONE", "Add a mobile number with its country code first.");
    const wedding = await db.weddings.findOne({ _id: wedding_id, status: "active" }, { session });
    if (!wedding) throw missing();
    const date = wedding.wedding_date?.toISOString().slice(0, 10) ?? null;
    if (date !== input.weddingDate) throw changed();
    if (kind === "wedding" && !reminderDue(date, weddingClock(now).date))
      throw new Problem(
        400,
        "WINDOW",
        "Wedding reminders open three days before the wedding, in India time.",
      );
    const rows = await db.attendance.find({ wedding_id, guest_id: _id }, { session }).toArray();
    const events = await db.events
      .find({ wedding_id, status: "active", _id: { $in: rows.map((row) => row.event_id) } }, { session })
      .toArray();
    if (!events.length) throw new Problem(400, "EVENTS", "Assign a celebration before messaging this guest.");
    if (kind !== "wedding" && input.action !== "prepare" && !active?.whatsapp_hash) throw changed();
    // Bind confirmation to the opened invitation. Replies increment both counters,
    // leaving this revision stable. Planner changes increment only guest.version.
    const proof = () =>
      sign("opened", [
        user.id,
        wedding_id,
        _id,
        kind,
        input.previous,
        input.version,
        guest.version - (guest.reply_revision ?? 0),
        phone,
        guest.name,
        date,
        wedding.couple,
        wedding.city,
        events.map((e) => [e._id.toHexString(), e.version ?? 0]).sort(),
        kind === "wedding" ? null : active?.whatsapp_hash,
      ]);
    if (input.action === "confirm") {
      if (input.proof !== proof()) throw changed();
      // Host confirmation is separate from RSVP state, so a guest's open form stays valid.
      await db.guests.updateOne(
        { wedding_id, _id },
        {
          $set: {
            ["shared." + kind]: now.toISOString(),
            ...(kind === "wedding" && date ? { "shared.weddingDate": date } : {}),
          },
        },
        { session },
      );
      return { message: "Marked sent." };
    }
    const pending = new Set(
      rows.filter((r) => r.rsvp_status === "pending").map((r) => r.event_id.toHexString()),
    );
    const clock = weddingClock(now);
    const selected = events
      .map(scheduleItem)
      .filter((e) => !isCompleted(e, clock) && (kind !== "pending" || pending.has(e.id)))
      .sort(bySchedule);
    if (kind !== "wedding" && !selected.length)
      throw new Problem(409, "CLOSED", "There are no open celebrations for this message.");
    const couple = wedding.couple.partner1_name + " & " + wedding.couple.partner2_name;
    const details = [date && formatDate(date, true), wedding.city].filter(Boolean).join(" · ");
    const greeting = "Dear " + invitationName(guest.name) + ",\n\n";
    let text =
      greeting +
      "Our wedding is just around the corner! We’re so grateful for your love and blessings as we begin this new chapter together.\n\n" +
      details;
    let current = guest.version;
    let url: string | undefined;
    if (kind !== "wedding") {
      if (active && events.some((e) => !active.event_ids.some((eventId) => eventId.equals(e._id))))
        throw new Problem(409, "SCOPE", "The celebrations changed. Replace this guest’s RSVP link first.");
      const rsvp = active ?? {
        preparation,
        event_ids: events.map((e) => e._id),
        token_hash: linkHash(randomBytes(32).toString("base64url")),
        expires_at: new Date(now.getTime() + 30 * 86400000),
        attempts: [],
      };
      // A repeatable private alias shares the original invitation's scope, expiry and revocation.
      // Neither the manually copied token nor the WhatsApp token is stored in plaintext.
      const token = createHmac("sha256", process.env.AUTH_SECRET!)
        .update("vivahly:whatsapp:rsvp:" + wedding_id + ":" + _id + ":" + rsvp.token_hash)
        .digest("base64url");
      const whatsapp_hash = linkHash(token);
      if (!active) {
        await db.guests.updateOne(
          { wedding_id, _id },
          {
            $set: { rsvp: { ...rsvp, whatsapp_hash }, updated_at: now },
            $inc: { version: 1 },
            $unset: { "shared.invite": "", "shared.pending": "" },
          },
          { session },
        );
        current++;
      } else if (active.whatsapp_hash !== whatsapp_hash) {
        await db.guests.updateOne(
          { wedding_id, _id },
          { $set: { "rsvp.whatsapp_hash": whatsapp_hash } },
          { session },
        );
      }
      const schedule = selected
        .map((e) =>
          [
            e.name,
            e.date ? formatDate(e.date, true) : "Date to be announced",
            e.time && e.time + " IST",
            e.venue,
          ]
            .filter(Boolean)
            .join(" · "),
        )
        .join("\n");
      url = invitationUrl(token);
      text =
        greeting +
        (kind === "pending"
          ? "We’d love to know if you can join us. When you have a moment, could you let us know who’s coming to these celebrations?"
          : "We’d love to celebrate our wedding with you! Please let us know which celebrations you can join and how many of you will be there.") +
        "\n\n" +
        schedule;
    }
    const signature = "\n\nWith love,\n" + couple;
    // Click to Chat accepts plain text. Keep the URL intact and clear of punctuation.
    const message = text + signature + (url ? "\n\nView your invitation and RSVP\n" + url : "");
    return { message, url, version: current, phone, proof: input.action === "open" ? proof() : undefined };
  });
}
