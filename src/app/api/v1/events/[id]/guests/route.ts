import { endpoint } from "@/server/common/api";
import { listGuests } from "@/server/modules/guests/read";
import { assignGuest } from "@/server/modules/guests/service";

type Params = Awaited<RouteContext<"/api/v1/events/[id]/guests">["params"]>;
export const GET = endpoint<Params>((u, p) => listGuests(u, { event: p.id }));
export const POST = endpoint<Params>((u, p, b) => assignGuest(u, p.id, b), 201);
