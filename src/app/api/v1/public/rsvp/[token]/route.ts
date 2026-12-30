import { rsvpEndpoint } from "@/server/common/api";
import { submitLink } from "@/server/modules/guests/links";

type Params = Awaited<RouteContext<"/api/v1/public/rsvp/[token]">["params"]>;
export const POST = rsvpEndpoint<Params>((p, b) => submitLink(p.token, b));
