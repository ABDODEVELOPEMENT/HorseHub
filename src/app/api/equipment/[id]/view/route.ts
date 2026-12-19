import { forbidden } from "@/server/errors";
import { clientIp } from "@/server/http/client-info";
import { handle, isCrossSite } from "@/server/http/route";
import { enforce } from "@/server/services/rate-limit";
import { recordView } from "@/server/services/views";

/** Counts a page view, once per browser session (see <ViewTracker>). */
export function POST(request: Request, ctx: RouteContext<"/api/equipment/[id]/view">) {
  return handle("/api/equipment/[id]/view", request, async () => {
    if (isCrossSite(request.headers)) throw forbidden("Requests from other sites are not allowed.");
    await enforce("view:ip", clientIp(request.headers));
    await recordView("equipment", (await ctx.params).id);
    return Response.json({ ok: true });
  });
}
