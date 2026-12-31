import { endpoint } from "@/server/common/api";
import { editGuest, removeGuest } from "@/server/modules/guests/service";

type Params = Awaited<RouteContext<"/api/v1/guests/[id]">["params"]>;
export const PATCH = endpoint<Params>((u, p, b) => editGuest(u, p.id, b));
export const DELETE = endpoint<Params>((u, p, _body, q) => removeGuest(u, p.id, q.get("version")));
