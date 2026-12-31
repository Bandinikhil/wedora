import { endpoint } from "@/server/common/api";
import { modify, readOne } from "@/server/modules/planning/service";
type Params = { id: string };
export const GET = endpoint<Params>((u, p) => readOne(u, p.id, "budgets"));
export const PATCH = endpoint<Params>((u, p, b) => modify(u, p.id, "budgets", b));
export const DELETE = endpoint<Params>((u, p, _b, q) =>
  modify(
    u,
    p.id,
    "budgets",
    { version: q.get("version")?.match(/^\d+$/) ? Number(q.get("version")) : null },
    true,
  ),
);
