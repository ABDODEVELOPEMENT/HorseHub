"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import {
  attachMediaAction, moveMediaAction, prepareUploadAction, removeMediaAction, updateMediaAltAction,
} from "@/app/(site)/dashboard/listings/actions";
import {
  attachEquipmentMediaAction, moveEquipmentMediaAction, prepareEquipmentUploadAction, removeEquipmentMediaAction, updateEquipmentMediaAltAction,
} from "@/app/(site)/dashboard/equipment/actions";
import { ACCEPT_ATTR, checkFile, kindOf, MEDIA_RULES, type MediaKind, type StorageProvider } from "@/lib/media";
import { cn } from "@/lib/cn";

export type ManagedMedia = {
  id: string;
  type: MediaKind;
  url: string;
  alt: string | null;
  width: number | null;
  height: number | null;
  posterUrl: string | null;
  durationSec: number | null;
};

type Scope = "horses" | "equipment";

/** Server actions per kind of listing; both sets share the same signatures. */
const ACTIONS = {
  horses: { prepare: prepareUploadAction, attach: attachMediaAction, move: moveMediaAction, remove: removeMediaAction, alt: updateMediaAltAction },
  equipment: {
    prepare: prepareEquipmentUploadAction, attach: attachEquipmentMediaAction, move: moveEquipmentMediaAction,
    remove: removeEquipmentMediaAction, alt: updateEquipmentMediaAltAction,
  },
} as const;
type Actions = (typeof ACTIONS)[Scope];

const PHOTO_ACCEPT = MEDIA_RULES.IMAGE.mimeTypes.join(",");

type Props = {
  ownerId: string;
  /** "equipment" listings take photos only. */
  scope?: Scope;
  media: ManagedMedia[];
  limits: { photos: number; videos: number; planName: string };
  storage: StorageProvider;
};

type Upload = { key: string; name: string; progress: number; error?: string; done?: boolean };

/** Reads pixel size (and duration for video) in the browser before uploading. */
function readMetadata(file: File, kind: MediaKind): Promise<{ width: number; height: number; durationSec: number | null }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const done = () => URL.revokeObjectURL(url);
    if (kind === "IMAGE") {
      const img = new window.Image();
      img.onload = () => { done(); resolve({ width: img.naturalWidth, height: img.naturalHeight, durationSec: null }); };
      img.onerror = () => { done(); reject(new Error("This photo could not be read. Try a JPEG or PNG.")); };
      img.src = url;
    } else {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => { done(); resolve({ width: v.videoWidth || 1280, height: v.videoHeight || 720, durationSec: Number.isFinite(v.duration) ? v.duration : null }); };
      v.onerror = () => { done(); reject(new Error("This video could not be read in your browser. Try MP4 (H.264).")); };
      v.src = url;
    }
  });
}

/** Multipart upload with progress (fetch has no upload progress). */
function sendFile(target: { url: string; fields: Record<string, string> }, file: File, onProgress: (p: number) => void) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const body = new FormData();
    for (const [k, v] of Object.entries(target.fields)) body.append(k, v);
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", target.url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let json: Record<string, unknown> = {};
      try { json = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(json);
      else {
        // Local route: { error: "..." }; Cloudinary: { error: { message: "..." } }
        const err = json.error;
        const message = typeof err === "string" ? err : err && typeof err === "object" && "message" in err ? String(err.message) : null;
        reject(new Error(message ?? "Upload failed. Please try again."));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed — check your connection."));
    xhr.send(body);
  });
}

export function MediaManager({ ownerId, scope = "horses", media, limits, storage }: Props) {
  const actions: Actions = ACTIONS[scope];
  const photosOnly = scope === "equipment";
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const photos = media.filter((m) => m.type === "IMAGE");
  const videos = media.filter((m) => m.type === "VIDEO");
  const patch = (key: string, p: Partial<Upload>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function uploadOne(file: File, key: string) {
    const problem = checkFile(file.type, file.size);
    if (problem) throw new Error(problem);
    const kind = kindOf(file.type)!;
    if (photosOnly && kind !== "IMAGE") throw new Error("Only photos can be added here (JPEG, PNG, WebP or AVIF).");
    const meta = await readMetadata(file, kind);
    if (kind === "IMAGE" && Math.max(meta.width, meta.height) < MEDIA_RULES.IMAGE.minEdgePx) {
      throw new Error(`Photos need to be at least ${MEDIA_RULES.IMAGE.minEdgePx} px on the long edge.`);
    }
    const prep = await actions.prepare(ownerId, { mime: file.type, size: file.size });
    if (!prep.ok) throw new Error(prep.error);

    const res = await sendFile(prep.target, file, (p) => patch(key, { progress: p }));
    const fromCloud = prep.target.provider === "cloudinary";
    const attached = await actions.attach(ownerId, {
      url: String(fromCloud ? res.secure_url : res.url),
      publicId: fromCloud ? String(res.public_id) : null,
      mime: file.type,
      width: Number(fromCloud ? res.width : meta.width) || meta.width,
      height: Number(fromCloud ? res.height : meta.height) || meta.height,
      durationSec: kind === "VIDEO" ? (fromCloud && typeof res.duration === "number" ? res.duration : meta.durationSec) : null,
    });
    if (!attached.ok) throw new Error(attached.error);
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    const queued = list.map((f, i) => ({ key: `${Date.now()}-${i}`, name: f.name, progress: 0 }));
    setUploads(queued);
    setBusy(true);
    for (let i = 0; i < list.length; i++) {
      try {
        await uploadOne(list[i], queued[i].key);
        patch(queued[i].key, { progress: 1, done: true });
        router.refresh();
      } catch (e) {
        patch(queued[i].key, { error: e instanceof Error ? e.message : "Upload failed." });
      }
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Something went wrong.");
      else { setError(null); router.refresh(); }
    });

  if (storage === "none") {
    return (
      <p className="border border-dashed border-line-strong p-6 text-sm leading-relaxed text-mute-2">
        Photo and video uploads aren&apos;t available yet: media storage (Cloudinary) has not been connected for this site.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      {storage === "local" && (
        <p className="text-xs text-mute">Development mode: files are stored in <code>public/uploads</code>. Connect Cloudinary for production.</p>
      )}

      <div
        className="flex flex-col items-center justify-center gap-4 border border-dashed border-line-strong px-6 py-10 text-center transition-colors hover:border-gold/60"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (!busy) void onFiles(e.dataTransfer.files); }}
      >
        <ImagePlus className="size-7 text-gold" strokeWidth={1.25} aria-hidden />
        <div>
          <p className="text-sm text-bone">{photosOnly ? "Drag photos here, or" : "Drag photos or videos here, or"}</p>
          <p className="mt-1 text-xs text-mute">
            {photosOnly
              ? `Photos: ${photos.length}/${limits.photos} on the ${limits.planName} plan · JPEG, PNG, WebP up to 15 MB`
              : `Photos: ${photos.length}/${limits.photos} · Videos: ${videos.length}/${limits.videos} on the ${limits.planName} plan · JPEG, PNG, WebP up to 15 MB · MP4, WebM, MOV up to 200 MB`}
          </p>
        </div>
        <input ref={inputRef} id={`upload-${ownerId}`} type="file" accept={photosOnly ? PHOTO_ACCEPT : ACCEPT_ATTR} multiple className="sr-only" disabled={busy} onChange={(e) => void onFiles(e.target.files)} />
        <label htmlFor={`upload-${ownerId}`} className={cn("inline-flex h-9 cursor-pointer items-center border border-bone/30 px-4 text-[0.72rem] uppercase tracking-[0.22em] text-bone hover:border-gold hover:text-gold", busy && "pointer-events-none opacity-50")}>
          Choose files
        </label>
      </div>

      {uploads.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {uploads.map((u) => (
            <li key={u.key} className="flex items-center gap-4 text-sm">
              <span className="w-48 truncate text-mute-2">{u.name}</span>
              {u.error ? (
                <span className="text-red-300">{u.error}</span>
              ) : u.done ? (
                <span className="text-gold">Added</span>
              ) : (
                <span className="flex flex-1 items-center gap-3">
                  <span className="h-1 flex-1 bg-ink-3"><span className="block h-full bg-gold transition-all" style={{ width: `${Math.round(u.progress * 100)}%` }} /></span>
                  <Loader2 className="size-4 animate-spin text-mute" aria-hidden />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

      <div>
        <h3 className="eyebrow">Photos</h3>
        {photos.length === 0 ? (
          <p className="mt-4 text-sm text-mute-2">
            {photosOnly
              ? "No photos yet. The first photo is the cover — show the whole item in good light, then close-ups of wear, labels and size."
              : "No photos yet. The first photo is the cover — choose a wide, sharp shot of the whole horse."}
          </p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {photos.map((m, i) => (
              <MediaTile key={m.id} item={m} index={i} count={photos.length} pending={pending} act={act} actions={actions} />
            ))}
          </ul>
        )}
      </div>

      {!photosOnly && <div>
        <h3 className="eyebrow">Videos</h3>
        {videos.length === 0 ? (
          <p className="mt-4 text-sm text-mute-2">
            {limits.videos === 0 ? `Videos are included from the Professional plan.` : "No videos yet. Buyers value footage of all three paces and the horse under saddle."}
          </p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {videos.map((m, i) => (
              <MediaTile key={m.id} item={m} index={i} count={videos.length} pending={pending} act={act} actions={actions} />
            ))}
          </ul>
        )}
      </div>}
    </div>
  );
}

function MediaTile({ item, index, count, pending, act, actions }: {
  actions: Actions;
  item: ManagedMedia;
  index: number;
  count: number;
  pending: boolean;
  act: (fn: () => Promise<{ ok: boolean; error?: string }>) => void;
}) {
  const [alt, setAlt] = useState(item.alt ?? "");
  const [confirm, setConfirm] = useState(false);
  const isCover = item.type === "IMAGE" && index === 0;
  const iconBtn = "flex size-8 items-center justify-center bg-ink/75 text-bone backdrop-blur-md hover:text-gold disabled:opacity-40";

  return (
    <li className={cn("border", isCover ? "border-gold/60" : "border-line")}>
      <div className="relative aspect-[4/3] bg-ink-2">
        {item.type === "IMAGE" ? (
          <Image src={item.url} alt={item.alt ?? ""} fill sizes="(min-width: 1280px) 22vw, (min-width: 640px) 40vw, 90vw" quality={70} className="object-cover" />
        ) : item.posterUrl ? (
          <Image src={item.posterUrl} alt="" fill sizes="300px" quality={70} className="object-cover" />
        ) : (
          <video src={item.url} preload="metadata" muted className="h-full w-full object-cover" aria-hidden />
        )}
        {isCover && <span className="absolute left-2 top-2 flex items-center gap-1 bg-gold px-2 py-1 text-[0.6rem] uppercase tracking-[0.18em] text-ink"><Star className="size-3" aria-hidden />Cover</span>}
        {item.type === "VIDEO" && <span className="absolute left-2 top-2 flex items-center gap-1 bg-ink/75 px-2 py-1 text-[0.6rem] uppercase tracking-[0.18em] text-bone"><Video className="size-3" aria-hidden />{item.durationSec ? `${Math.floor(item.durationSec / 60)}:${String(item.durationSec % 60).padStart(2, "0")}` : "Video"}</span>}
        <div className="absolute right-2 top-2 flex gap-1">
          <button type="button" className={iconBtn} disabled={pending || index === 0} onClick={() => act(() => actions.move(item.id, "earlier"))} aria-label="Move earlier"><ArrowLeft className="size-4" /></button>
          <button type="button" className={iconBtn} disabled={pending || index === count - 1} onClick={() => act(() => actions.move(item.id, "later"))} aria-label="Move later"><ArrowRight className="size-4" /></button>
          <button type="button" className={cn(iconBtn, "hover:text-red-300")} disabled={pending} onClick={() => setConfirm(true)} aria-label="Remove"><Trash2 className="size-4" /></button>
        </div>
        {confirm && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/90 p-4 text-center">
            <p className="text-sm text-bone">Remove this {item.type === "IMAGE" ? "photo" : "video"}?</p>
            <div className="flex gap-2">
              <button type="button" className="h-8 bg-red-500/80 px-3 text-[0.68rem] uppercase tracking-[0.18em] text-bone hover:bg-red-500" disabled={pending} onClick={() => { setConfirm(false); act(() => actions.remove(item.id)); }}>Remove</button>
              <Button variant="outline" size="sm" className="h-8" onClick={() => setConfirm(false)}>Keep</Button>
            </div>
          </div>
        )}
      </div>
      <div className="space-y-2 p-3">
        <label htmlFor={`alt-${item.id}`} className="text-[0.62rem] uppercase tracking-[0.2em] text-mute">Description (for accessibility)</label>
        <input
          id={`alt-${item.id}`}
          value={alt}
          maxLength={160}
          onChange={(e) => setAlt(e.target.value)}
          onBlur={() => alt.trim() !== (item.alt ?? "") && act(() => actions.alt(item.id, alt))}
          className={cn(inputClass, "py-2 text-xs")}
        />
        {item.type === "IMAGE" && !isCover && (
          <button type="button" disabled={pending} onClick={() => act(() => actions.move(item.id, "cover"))} className="text-[0.66rem] uppercase tracking-[0.18em] text-mute hover:text-gold">
            Make cover photo
          </button>
        )}
      </div>
    </li>
  );
}
