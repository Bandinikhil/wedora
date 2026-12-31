import { endpoint } from "@/server/common/api";
import { objectId } from "@/server/common/errors";
import { authorize } from "@/server/modules/members/service";
import { downloadPdf } from "@/server/modules/planning/files";
export const GET = endpoint<{ id: string }>(async (u, p) =>
  downloadPdf((await authorize(u)).wedding_id, objectId(p.id)),
);
