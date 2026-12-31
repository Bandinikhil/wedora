import { endpoint } from "@/server/common/api";
import { bulkAssign } from "@/server/modules/guests/bulk";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/guests/assign">["params"]>;
export const POST = endpoint<Params>((user, { id }, body, _q, key) => bulkAssign(user, id, body, key));
