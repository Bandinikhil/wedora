import { endpoint } from "@/server/common/api";
import { summary } from "@/server/modules/guests/read";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]/rsvp/summary">["params"]>;
export const GET = endpoint<Params>((u, p) => summary(u, p.id));
