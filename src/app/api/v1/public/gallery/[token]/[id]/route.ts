import { handle } from "@/server/common/api";
import { requireStorage } from "@/server/integrations/storage/r2";
import { resolveLink } from "@/server/modules/gallery/access";
import { image } from "@/server/modules/gallery/service";
export const GET = handle<{ token: string; id: string }>(async (request, { token, id }) => {
  const storage = await requireStorage();
  const { link } = await resolveLink(token, "view", storage);
  return image(link, storage, id, new URL(request.url).searchParams.get("size"));
}, 200);
