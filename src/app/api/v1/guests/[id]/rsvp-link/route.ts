import { endpoint } from "@/server/common/api";
import { manageLink } from "@/server/modules/guests/links";

type Params = Awaited<RouteContext<"/api/v1/guests/[id]/rsvp-link">["params"]>;
export const POST = endpoint<Params>((u, p, b) => manageLink(u, p.id, b));
