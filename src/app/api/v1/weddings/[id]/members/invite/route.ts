import { endpoint } from "@/server/common/api";
import { issue } from "@/server/modules/invitations/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/members/invite">["params"]>;
export const POST = endpoint<Params>((u, p, b) => issue(u, p.id, b), 201);
