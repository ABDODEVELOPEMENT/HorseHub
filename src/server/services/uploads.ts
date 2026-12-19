import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { equipmentPhotoQuota, getOwnedEquipment } from "@/lib/equipment";
import { LOCAL_UPLOAD_ROOT, storageProvider, type MediaScope } from "@/lib/integrations/media-storage";
import { getOwnedHorse, mediaQuota } from "@/lib/listings";
import { checkFile, kindOf, MEDIA_RULES, type MediaKind } from "@/lib/media";
import type { Actor } from "../authz";
import { conflict, invalid, notFound } from "../errors";
import { detectMime } from "../file-signature";
import { idSchema, parse } from "../validate";

const uploadSchema = z.object({ file: z.instanceof(File), ownerId: idSchema, scope: z.enum(["horses", "equipment"]) });

/** Ownership and plan quota for the listing the file is meant for. */
async function checkOwner(actor: Actor, scope: MediaScope, ownerId: string, kind: MediaKind) {
  const gone = () => notFound("Listing not found.");
  if (scope === "equipment") {
    if (kind !== "IMAGE") throw invalid("Equipment listings take photos only.");
    if (!(await getOwnedEquipment(ownerId, actor.id))) throw gone();
    const quota = await equipmentPhotoQuota(ownerId, actor.id);
    if (quota.remaining <= 0) throw conflict(quota.message);
    return;
  }
  if (!(await getOwnedHorse(ownerId, actor.id))) throw gone();
  const quota = await mediaQuota(ownerId, actor.id, kind);
  if (quota.remaining <= 0) throw conflict(quota.message);
}

/** Development-only storage, used while Cloudinary is not configured. The stored name and extension are ours, never the client's. */
export async function storeLocalUpload(actor: Actor, form: unknown): Promise<{ url: string }> {
  if (storageProvider() !== "local") throw notFound("Local uploads are disabled.");
  const { file, ownerId, scope } = parse(uploadSchema, form, { message: "Invalid upload." });

  const problem = checkFile(file.type, file.size);
  if (problem) throw invalid(problem);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectMime(bytes);
  if (!mime || kindOf(mime) !== kindOf(file.type)) throw invalid("This file isn't a photo or video we can read. Try exporting it again.");
  const kind = kindOf(mime)!;
  await checkOwner(actor, scope, ownerId, kind);

  const name = `${randomUUID()}.${MEDIA_RULES[kind].extensions[mime]}`;
  // Development only: keep the bundler from tracing the whole project for these paths.
  const dir = path.join(/*turbopackIgnore: true*/ LOCAL_UPLOAD_ROOT, scope, ownerId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(/*turbopackIgnore: true*/ dir, name), bytes);
  return { url: `/uploads/${scope}/${ownerId}/${name}` };
}
