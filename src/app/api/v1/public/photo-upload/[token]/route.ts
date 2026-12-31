import { handle } from "@/server/common/api";
import { upload } from "@/server/modules/gallery/upload";
export const PUT = handle<{ token: string }>((request, { token }) => upload(request, token), 201);
