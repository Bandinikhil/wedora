import { endpoint } from "@/server/common/api";
import { directory } from "@/server/modules/members/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/members">["params"]>;
export const GET = endpoint<Params>((u, p) => directory(u, p.id));
