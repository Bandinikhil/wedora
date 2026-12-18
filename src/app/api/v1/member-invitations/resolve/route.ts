import { endpoint } from "@/server/common/api";
import { parseLink } from "@/server/modules/invitations/service";

type Params = Awaited<RouteContext<"/api/v1/member-invitations/resolve">["params"]>;
export const POST = endpoint<Params>((u, _params, b) => parseLink(u, b));
