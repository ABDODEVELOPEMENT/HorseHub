"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { coverSizes } from "@/lib/image-sizes";

export type GalleryPhoto = {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  credit?: string | null;
  creditUrl?: string | null;
};

/** Editorial photo grid with a keyboard-accessible lightbox built on <dialog>. */
export function PhotoGallery({ photos, horseName }: { photos: GalleryPhoto[]; horseName: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();
  const step = useCallback((dir: 1 | -1) => setIndex((i) => (i + dir + photos.length) % photos.length), [photos.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (!dialog.open) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  if (photos.length === 0) return null;
  const current = photos[index];

  return (
    <>
      <ul className={cn("grid gap-3", photos.length === 1 ? "grid-cols-1" : photos.length === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3")}>
        {photos.map((p, i) => (
          <li key={p.id} className={cn(i === 0 && photos.length > 2 && "col-span-2 row-span-2")}>
            <button
              type="button"
              onClick={() => open(i)}
              className="group relative block aspect-[4/3] h-full w-full overflow-hidden bg-ink-2"
              aria-label={`Open photo ${i + 1} of ${photos.length}: ${p.alt}`}
            >
              <Image
                src={p.url}
                alt={p.alt}
                fill
                sizes={coverSizes(i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw", 4 / 3)}
                quality={i === 0 ? 90 : 80}
                className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-cinema)] group-hover:scale-[1.04]"
              />
              <span className="absolute bottom-3 right-3 flex size-9 items-center justify-center bg-ink/70 text-bone opacity-0 backdrop-blur-md transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                <Expand className="size-4" strokeWidth={1.5} aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={`${horseName} photo gallery`}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink/95 p-0 text-bone backdrop:bg-ink/90"
        onClick={(e) => e.target === dialogRef.current && close()}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-4 md:px-8">
            <p className="text-[0.7rem] uppercase tracking-[0.24em] text-mute-2" aria-live="polite">
              {horseName} · {index + 1} / {photos.length}
            </p>
            <button type="button" onClick={close} className="flex size-10 items-center justify-center text-bone/80 hover:text-gold" aria-label="Close gallery">
              <X className="size-5" strokeWidth={1.5} />
            </button>
          </div>
          <div className="relative min-h-0 flex-1">
            <Image key={current.id} src={current.url} alt={current.alt} fill sizes="100vw" quality={90} className="animate-fade-in object-contain" />
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Previous photo"
                  className="absolute left-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center bg-ink/60 text-bone backdrop-blur-md transition-colors hover:text-gold md:left-6">
                  <ChevronLeft className="size-5" strokeWidth={1.5} />
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Next photo"
                  className="absolute right-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center bg-ink/60 text-bone backdrop-blur-md transition-colors hover:text-gold md:right-6">
                  <ChevronRight className="size-5" strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>
          <div className="min-h-12 px-5 py-4 text-center text-xs text-mute md:px-8">
            {current.alt}
            {current.credit && (
              <>
                {" · Photo: "}
                {current.creditUrl ? (
                  <a href={current.creditUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-bone">
                    {current.credit}
                  </a>
                ) : (
                  current.credit
                )}
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
