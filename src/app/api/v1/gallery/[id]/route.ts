import { endpoint } from "@/server/common/api";
import { requireStorage } from "@/server/integrations/storage/r2";
import { authorize } from "@/server/modules/members/service";
import { image } from "@/server/modules/gallery/service";
export const GET = endpoint<{ id: string }>(async (u, p, _, q) =>
  image(await authorize(u), await requireStorage(), p.id, q.get("size")),
);
