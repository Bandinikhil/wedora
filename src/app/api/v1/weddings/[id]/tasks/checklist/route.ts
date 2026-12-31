import { endpoint } from "@/server/common/api";
import { addChecklist } from "@/server/modules/planning/service";
export const POST = endpoint<{ id: string }>((u, p, b) => addChecklist(u, p.id, b), 201);
