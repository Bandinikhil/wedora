import { endpoint } from "@/server/common/api";
import { respond } from "@/server/modules/invitations/service";

type Params = Awaited<RouteContext<"/api/v1/member-invitations/[token]/accept">["params"]>;
export const POST = endpoint<Params>((u, p) => respond(u, p.token, true));
