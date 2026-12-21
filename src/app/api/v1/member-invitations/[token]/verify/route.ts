import { endpoint } from "@/server/common/api";
import { verify } from "@/server/modules/invitations/service";

type Params = Awaited<RouteContext<"/api/v1/member-invitations/[token]/verify">["params"]>;
export const POST = endpoint<Params>((u, p) => verify(u, p.token));
