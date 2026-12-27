import { endpoint } from "@/server/common/api";
import { changeEventStatus } from "@/server/modules/events/service";

type Params = Awaited<RouteContext<"/api/v1/events/[id]/status">["params"]>;
export const PATCH = endpoint<Params>((u, p, b) => changeEventStatus(u, p.id, b));
