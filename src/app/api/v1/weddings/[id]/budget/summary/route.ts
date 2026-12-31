import { endpoint } from "@/server/common/api";
import { budget } from "@/server/modules/planning/service";
export const GET = endpoint<{ id: string }>((u, p) => budget(u, p.id));
