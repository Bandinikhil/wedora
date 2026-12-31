import { endpoint } from "@/server/common/api";
import { create, list } from "@/server/modules/planning/service";
export const GET = endpoint<{ id: string }>((u, p) => list(u, p.id, "vendors"));
export const POST = endpoint<{ id: string }>((u, p, b, _q, key) => create(u, p.id, "vendors", b, key), 201);
