import { endpoint } from "@/server/common/api";
import { whatsapp } from "@/server/modules/guests/whatsapp";

type Params = Awaited<RouteContext<"/api/v1/guests/[id]/whatsapp">["params"]>;
export const POST = endpoint<Params>((user, { id }, body) => whatsapp(user, id, body));
