import { endpoint } from "@/server/common/api";
import { celebration, saveEvent } from "@/server/modules/events/service";

type Params = Awaited<RouteContext<"/api/v1/events/[id]">["params"]>;
export const GET = endpoint<Params>((u, p) => celebration(u, p.id));
export const PATCH = endpoint<Params>((u, p, b) => saveEvent(u, b, { event: p.id }));
