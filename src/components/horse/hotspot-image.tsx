"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { FULL_BLEED_SIZES } from "@/lib/image-sizes";

export type Hotspot = { id: string; x: number; y: number; label: string; detail: string };

type Props = {
  src: string;
  alt: string;
  /** Natural image size — needed to map % coordinates through `object-fit: cover`. */
  width: number;
  height: number;
  hotspots: Hotspot[];
  priority?: boolean;
  sizes?: string;
  /** Must include a positioning class (relative/absolute); defaults to relative. */
  className?: string;
  imageClassName?: string;
  /** Keep hotspots clear of overlaid text, as a fraction of the container (0–1). */
  safeArea?: { top?: number; bottom?: number; left?: number; right?: number };
  children?: React.ReactNode;
};

type Placed = Hotspot & { left: number; top: number; visible: boolean; flip: boolean };

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Full-bleed photograph with interactive hotspots. Coordinates are stored as a
 * percentage of the *image*; we project them through object-cover so they stay
 * pinned to the horse at any viewport size.
 */
export function HotspotImage({
  src, alt, width, height, hotspots, priority, sizes = FULL_BLEED_SIZES, className, imageClassName, safeArea, children,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const baseId = useId();

  const layout = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const W = el.clientWidth;
    const H = el.clientHeight;
    const scale = Math.max(W / width, H / height);
    const iw = width * scale;
    const ih = height * scale;
    const ox = (W - iw) / 2;
    const oy = (H - ih) / 2;
    const s = { top: 0, bottom: 0, left: 0, right: 0, ...safeArea };
    setPlaced(
      hotspots.map((h) => {
        const left = ox + (h.x / 100) * iw;
        const top = oy + (h.y / 100) * ih;
        const visible = left > W * s.left + 24 && left < W * (1 - s.right) - 24 && top > H * s.top + 24 && top < H * (1 - s.bottom) - 24;
        return { ...h, left, top, visible, flip: left > W * 0.6 };
      }),
    );
  }, [hotspots, width, height, safeArea]);

  useIsoLayoutEffect(() => {
    layout();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setActive(null);
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-hotspot]")) setActive(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, [active]);

  return (
    <div ref={ref} className={cn("overflow-hidden", className ?? "relative")}>
      <Image src={src} alt={alt} fill loading={priority ? "eager" : undefined} fetchPriority={priority ? "high" : undefined} sizes={sizes} quality={90} className={cn("object-cover", imageClassName)} />
      {children}
      <ul className="absolute inset-0" aria-label="Highlights on this photograph">
        {placed.filter((p) => p.visible).map((p, i) => {
          const open = active === p.id;
          const panelId = `${baseId}-${p.id}`;
          const flip = p.flip;
          return (
            <li
              key={p.id}
              data-hotspot
              className="absolute z-10 animate-fade-in"
              style={{ left: p.left, top: p.top, animationDelay: `${600 + i * 180}ms` }}
              onMouseEnter={() => window.matchMedia("(hover: hover)").matches && setActive(p.id)}
              onMouseLeave={() => window.matchMedia("(hover: hover)").matches && setActive((a) => (a === p.id ? null : a))}
            >
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                aria-label={`${p.label}: show details`}
                onClick={() => setActive(open ? null : p.id)}
                className="relative -ml-5 -mt-5 flex size-10 items-center justify-center"
              >
                <span className="absolute inset-1.5 rounded-full border border-gold animate-pulse-ring" aria-hidden />
                <span
                  className={cn(
                    "relative flex size-7 items-center justify-center rounded-full bg-gold text-ink shadow-[0_0_0_6px_rgb(185_154_101/0.22),0_8px_24px_rgb(0_0_0/0.45)] transition-all duration-500",
                    open && "rotate-45 bg-bone",
                  )}
                >
                  <Plus className="size-3.5" strokeWidth={2} aria-hidden />
                </span>
              </button>
              <div
                id={panelId}
                role="region"
                aria-label={p.label}
                className={cn(
                  "absolute top-1/2 w-64 -translate-y-1/2 border border-line-strong bg-ink/85 p-5 backdrop-blur-xl transition-all duration-500 ease-[var(--ease-cinema)]",
                  flip ? "right-8 origin-right" : "left-8 origin-left",
                  open ? "visible scale-100 opacity-100" : "invisible scale-95 opacity-0",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="eyebrow">{p.label}</p>
                  <button type="button" className="text-mute hover:text-bone md:hidden" aria-label="Close" onClick={() => setActive(null)}>
                    <X className="size-3.5" />
                  </button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-bone/85">{p.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
