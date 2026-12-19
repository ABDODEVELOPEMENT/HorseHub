import { storageProvider } from "@/lib/integrations/media-storage";
import { requireActor } from "@/server/actor";
import { forbidden, invalid, notFound } from "@/server/errors";
import { handle, isCrossSite } from "@/server/http/route";
import { enforce } from "@/server/services/rate-limit";
import { storeLocalUpload } from "@/server/services/uploads";

/** Development-only upload target, used when Cloudinary is not configured. Production always answers 404. */
export function POST(request: Request) {
  return handle("/api/uploads/local", request, async () => {
    if (storageProvider() !== "local") throw notFound("Local uploads are disabled.");
    if (isCrossSite(request.headers)) throw forbidden("Requests from other sites are not allowed.");
    const actor = await requireActor("listing:manage");
    await enforce("upload:user", actor.id);
    const form = await request.formData().catch(() => null);
    if (!form) throw invalid("Invalid upload.");
    const { url } = await storeLocalUpload(actor, Object.fromEntries(form));
    return Response.json({ url, publicId: null });
  });
}
