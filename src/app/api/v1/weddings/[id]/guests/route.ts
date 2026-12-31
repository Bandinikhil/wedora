import { endpoint } from "@/server/common/api";
import { listGuests } from "@/server/modules/guests/read";
import { createGuest } from "@/server/modules/guests/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/guests">["params"]>;
export const GET = endpoint<Params>((u, p, _body, q) => listGuests(u, { wedding: p.id }, q.get("q") ?? ""));
export const POST = endpoint<Params>((u, p, b, _q, key) => createGuest(u, p.id, b, key), 201);
