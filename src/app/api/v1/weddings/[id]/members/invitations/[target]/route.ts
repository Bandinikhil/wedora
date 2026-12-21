import { endpoint } from "@/server/common/api";
import { issue, revoke } from "@/server/modules/invitations/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/members/invitations/[target]">["params"]>;
export const POST = endpoint<Params>((u, p, b) => issue(u, p.id, b, p.target));
export const DELETE = endpoint<Params>((u, p) => revoke(u, p.id, p.target));
