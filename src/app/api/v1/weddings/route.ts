import { endpoint } from "@/server/common/api";
import { createWedding } from "@/server/modules/weddings/service";

type Params = Awaited<RouteContext<"/api/v1/weddings">["params"]>;
export const POST = endpoint<Params>((u, _params, b) => createWedding(u, b), 201);
