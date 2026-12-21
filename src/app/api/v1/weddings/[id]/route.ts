import { endpoint } from "@/server/common/api";
import { wedding, editWedding } from "@/server/modules/weddings/service";

type Params = Awaited<RouteContext<"/api/v1/weddings/[id]">["params"]>;
export const GET = endpoint<Params>((u, p) => wedding(u, p.id));
export const PATCH = endpoint<Params>((u, p, b) => editWedding(u, p.id, b));
