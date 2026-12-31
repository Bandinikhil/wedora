import { endpoint } from "@/server/common/api";
import { create, list } from "@/server/modules/planning/service";
export const GET = endpoint<{ id: string }>((u, p) => list(u, p.id, "documents"));
export const POST = endpoint<{ id: string }>((u, p, b) => create(u, p.id, "documents", b), 201, 4_016_000);
