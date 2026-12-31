import { publicView } from "@/server/modules/experience/service";
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/public/invitation/[token]">) {
  const data = await publicView((await ctx.params).token);
  return Response.json(data, { status: data ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}
