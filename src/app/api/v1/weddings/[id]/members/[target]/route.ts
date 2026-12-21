import { endpoint } from "@/server/common/api";
import { changeMember } from "@/server/modules/members/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/members/[target]">["params"]>;
export const PATCH = endpoint<Params>((u, p, b) => changeMember(u, p.id, p.target, b));
export const DELETE = endpoint<Params>((u, p) => changeMember(u, p.id, p.target));
