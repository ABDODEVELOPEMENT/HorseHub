/** Upload rules shared by the browser uploader and the server. */

export type MediaKind = "IMAGE" | "VIDEO";

export const MEDIA_RULES = {
  IMAGE: {
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    extensions: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" } as Record<string, string>,
    maxBytes: 15 * 1024 * 1024,
    minEdgePx: 800,
  },
  VIDEO: {
    mimeTypes: ["video/mp4", "video/webm", "video/quicktime"],
    extensions: { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" } as Record<string, string>,
    maxBytes: 200 * 1024 * 1024,
    maxDurationSec: 600,
  },
} as const;

export const ACCEPT_ATTR = [...MEDIA_RULES.IMAGE.mimeTypes, ...MEDIA_RULES.VIDEO.mimeTypes].join(",");

export function kindOf(mime: string): MediaKind | null {
  if ((MEDIA_RULES.IMAGE.mimeTypes as readonly string[]).includes(mime)) return "IMAGE";
  if ((MEDIA_RULES.VIDEO.mimeTypes as readonly string[]).includes(mime)) return "VIDEO";
  return null;
}

/** Returns an error message, or null when the file is acceptable. */
export function checkFile(mime: string, size: number): string | null {
  const kind = kindOf(mime);
  if (!kind) return "Use JPEG, PNG, WebP or AVIF photos, or MP4, WebM or MOV videos.";
  const max = MEDIA_RULES[kind].maxBytes;
  if (size > max) return `${kind === "IMAGE" ? "Photos" : "Videos"} can be up to ${Math.round(max / 1024 / 1024)} MB.`;
  return null;
}

export type StorageProvider = "cloudinary" | "local" | "none";
