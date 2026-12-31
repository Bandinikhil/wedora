import { endpoint } from "@/server/common/api";
import { importContacts } from "@/server/modules/guests/bulk";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/guests/import">["params"]>;
export const POST = endpoint<Params>((user, { id }, body, _q, key) => importContacts(user, id, body, key));
