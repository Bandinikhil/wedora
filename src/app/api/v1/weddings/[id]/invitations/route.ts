import { endpoint } from "@/server/common/api";
import { authorize } from "@/server/modules/members/service";
import { studio, savePublication } from "@/server/modules/experience/service";
export const GET = endpoint<{ id: string }>(async (u, p) => studio(await authorize(u, p.id)));
export const PATCH = endpoint<{ id: string }>((u, p, b) => savePublication(u, p.id, b));
