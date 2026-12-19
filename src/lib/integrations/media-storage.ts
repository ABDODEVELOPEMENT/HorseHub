import "server-only";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { MEDIA_RULES, type MediaKind, type StorageProvider } from "@/lib/media";
import { logger } from "@/server/logger";

/**
 * Where seller photos and videos are stored.
 *  - cloudinary: production storage. Browsers upload directly with a short-lived signature.
 *  - local:      development only, when Cloudinary is not configured. Files go to public/uploads.
 *  - none:       production without Cloudinary. Uploads are refused with an honest message.
 */
export function storageProvider(): StorageProvider {
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) return "cloudinary";
  return process.env.NODE_ENV === "production" ? "none" : "local";
}

let configured = false;
function client() {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

/** Which kind of listing an upload belongs to; also its storage folder name. */
export type MediaScope = "horses" | "equipment";
export const MEDIA_SCOPES: readonly MediaScope[] = ["horses", "equipment"];

export const mediaFolder = (ownerId: string, scope: MediaScope = "horses") => `horsehub/${scope}/${ownerId}`;
export const LOCAL_UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

export type UploadTarget =
  | { provider: "cloudinary"; url: string; fields: Record<string, string> }
  | { provider: "local"; url: string; fields: Record<string, string> };

/** Signed parameters for one direct browser upload, scoped to the listing's folder. */
export function createUploadTarget(ownerId: string, kind: MediaKind, scope: MediaScope = "horses"): UploadTarget | null {
  const provider = storageProvider();
  if (provider === "local") return { provider, url: "/api/uploads/local", fields: { ownerId, scope, kind } };
  if (provider !== "cloudinary") return null;

  // Signed with the rest, so the browser can't drop it: Cloudinary checks the real content and refuses other formats.
  const allowedFormats = Object.values(MEDIA_RULES[kind].extensions).join(",");
  const params = { allowed_formats: allowedFormats, folder: mediaFolder(ownerId, scope), timestamp: Math.floor(Date.now() / 1000) };
  const signature = client().utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!);
  const resource = kind === "VIDEO" ? "video" : "image";
  return {
    provider,
    url: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${resource}/upload`,
    fields: { api_key: process.env.CLOUDINARY_API_KEY!, allowed_formats: allowedFormats, folder: params.folder, timestamp: String(params.timestamp), signature },
  };
}

const LOCAL_FILE = /^\/uploads\/(horses|equipment)\/([a-z0-9]+)\/[a-f0-9-]{36}\.(jpg|png|webp|avif|mp4|webm|mov)$/;

/** Only URLs we issued for this listing may be attached to it. */
export function isAllowedMediaUrl(url: string, publicId: string | null | undefined, ownerId: string, scope: MediaScope = "horses"): boolean {
  const provider = storageProvider();
  if (provider === "cloudinary") {
    const prefix = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`;
    return url.startsWith(prefix) && !!publicId && publicId.startsWith(`${mediaFolder(ownerId, scope)}/`) && url.includes(publicId);
  }
  if (provider === "local") {
    const m = LOCAL_FILE.exec(url);
    return !!m && m[1] === scope && m[2] === ownerId;
  }
  return false;
}

/** Poster frame for a Cloudinary video (first second); none for local files. */
export function videoPosterUrl(url: string, publicId: string | null | undefined): string | null {
  if (!publicId || !url.startsWith("https://res.cloudinary.com/")) return null;
  return `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload/so_1,w_1280,c_limit/${publicId}.jpg`;
}

/** Best-effort removal of the stored file; the database row is the source of truth. */
export async function deleteStoredMedia(media: { url: string; publicId: string | null; type: MediaKind }) {
  try {
    if (media.publicId && media.url.startsWith("https://res.cloudinary.com/") && storageProvider() === "cloudinary") {
      await client().uploader.destroy(media.publicId, { resource_type: media.type === "VIDEO" ? "video" : "image", invalidate: true });
    } else if (LOCAL_FILE.test(media.url)) {
      await unlink(path.join(process.cwd(), "public", media.url));
    }
  } catch (err) {
    logger.warn("stored file could not be deleted", { url: media.url, error: err });
  }
}
