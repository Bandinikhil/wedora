import { endpoint } from "@/server/common/api";
import { discover } from "@/server/modules/planning/discover";
export const POST = endpoint((u, _p, b) => discover(u, b));
