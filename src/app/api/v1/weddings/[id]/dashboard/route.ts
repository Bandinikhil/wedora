import { endpoint } from "@/server/common/api";
import { dashboard } from "@/server/modules/dashboard/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/dashboard">["params"]>;
export const GET = endpoint<Params>((u, p) => dashboard(u, p.id));
