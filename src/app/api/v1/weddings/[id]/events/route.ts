import { endpoint } from "@/server/common/api";
import { celebrations, saveEvent } from "@/server/modules/events/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/events">["params"]>;
export const GET = endpoint<Params>((u, p) => celebrations(u, p.id));
export const POST = endpoint<Params>((u, p, b) => saveEvent(u, b, { wedding: p.id }), 201);
