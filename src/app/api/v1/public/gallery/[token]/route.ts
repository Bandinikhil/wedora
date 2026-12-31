import { handle } from "@/server/common/api";
import { requireStorage } from "@/server/integrations/storage/r2";
import { resolveLink } from "@/server/modules/gallery/access";
import { listPhotos } from "@/server/modules/gallery/service";
export const GET = handle<{ token: string }>(async (request, { token }) => {
  const storage = await requireStorage();
  const { link } = await resolveLink(token, "view", storage);
  return listPhotos(link, storage, "", new URL(request.url).searchParams.get("after") ?? "");
}, 200);
