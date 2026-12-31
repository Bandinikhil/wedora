import { endpoint, handle } from "@/server/common/api";
import { identity } from "@/server/auth/service";
import { Problem } from "@/server/common/errors";
import { requireStorage } from "@/server/integrations/storage/r2";
import { authorize } from "@/server/modules/members/service";
import { listPhotos, mutate } from "@/server/modules/gallery/service";
import { upload } from "@/server/modules/gallery/upload";

export const GET = endpoint(async (user, _, __, q) =>
  listPhotos(await authorize(user), await requireStorage(), q.get("event") ?? "", q.get("after") ?? ""),
);
export const POST = endpoint(async (user, _, body) => mutate(await authorize(user), body));
export const PUT = handle(async (request) => {
  const user = await identity();
  if (!user) throw new Problem(401, "SESSION", "Please sign in again.");
  return upload(request, await authorize(user));
}, 201);
