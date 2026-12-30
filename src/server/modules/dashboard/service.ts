import "server-only";
import { daysUntil, weddingClock } from "@/lib/wedding";
import { appOrigin, type Identity } from "@/server/auth/service";
import { localDelivery, testSender } from "@/server/integrations/email/service";
import { readCelebrations } from "../events/service";
import { authorize, readDirectory, type ActiveMember } from "../members/service";
import { readSummary } from "../guests/read";
import { readWedding } from "../weddings/service";

export async function dashboard(user: Identity, id: string) {
  return readDashboard(await authorize(user, id));
}

// All reads share the active membership established for this request.
export async function readDashboard(member: ActiveMember) {
  const [wedding, events, people] = await Promise.all([
    readWedding(member),
    readCelebrations(member),
    readDirectory(member),
  ]);
  const { date: asOf, time: asOfTime } = weddingClock();
  const testEmailOnly = member.role === "admin" && testSender() && !localDelivery(appOrigin());
  return {
    wedding,
    events,
    guests: await readSummary(member, events),
    ...people,
    testEmailOnly,
    asOf,
    asOfTime,
    countdown: daysUntil(wedding.date, asOf),
  };
}
export type DashboardData = Awaited<ReturnType<typeof dashboard>>;
