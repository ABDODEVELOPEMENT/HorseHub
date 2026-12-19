"use client";

import Image from "next/image";
import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { saveHotspotsAction } from "@/app/(site)/dashboard/listings/actions";
import { cn } from "@/lib/cn";

type Point = { key: string; x: number; y: number; label: string; detail: string };
type Props = {
  horseId: string;
  cover: { url: string; width: number; height: number; alt: string } | null;
  initial: { x: number; y: number; label: string; detail: string }[];
};

const MAX = 6;
const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Place up to six highlights on the cover photo. Click to add, drag to move,
 * arrow keys to nudge (Shift for bigger steps), Delete to remove.
 */
export function HotspotEditor({ horseId, cover, initial }: Props) {
  const router = useRouter();
  // Keys double as element ids, so they must match between server and client render.
  const idPrefix = useId();
  const seq = useRef(initial.length);
  const newKey = () => `${idPrefix}p${seq.current++}`;
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ key: string; moved: boolean } | null>(null);
  const [points, setPoints] = useState<Point[]>(() => initial.map((p, i) => ({ ...p, key: `${idPrefix}p${i}` })));
  const [selected, setSelected] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  if (!cover) {
    return <p className="border border-dashed border-line-strong p-6 text-sm text-mute-2">Upload a cover photo first. Highlights are pinned to it on the public listing.</p>;
  }

  const update = (key: string, patch: Partial<Point>) => {
    setPoints((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
    setDirty(true);
  };
  const remove = (key: string) => {
    setPoints((ps) => ps.filter((p) => p.key !== key));
    setSelected(null);
    setDirty(true);
  };
  const toPercent = (clientX: number, clientY: number) => {
    const r = frame.current!.getBoundingClientRect();
    return { x: clamp(((clientX - r.left) / r.width) * 100), y: clamp(((clientY - r.top) / r.height) * 100) };
  };

  const onFrameClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    if (points.length >= MAX) {
      setMessage({ ok: false, text: `You can add up to ${MAX} highlights.` });
      return;
    }
    const key = newKey();
    setPoints((ps) => [...ps, { key, ...toPercent(e.clientX, e.clientY), label: "", detail: "" }]);
    setSelected(key);
    setDirty(true);
    setMessage(null);
  };

  const save = () =>
    startTransition(async () => {
      const res = await saveHotspotsAction(horseId, points.map(({ x, y, label, detail }) => ({ x, y, label, detail })));
      setMessage(res.ok ? { ok: true, text: res.message ?? "Saved." } : { ok: false, text: res.error });
      if (res.ok) { setDirty(false); router.refresh(); }
    });

  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-mute-2">
        Click the photo to pin a highlight — conformation, a scar the buyer should know about, a brand, the eye. Drag pins to move them.
        Every highlight is listed on your listing page. On the large photo at the top, pins in the lower half or near the edges sit
        behind the title and price, so they only appear in that list — place your most important pins in the upper half.
      </p>
      <div
        ref={frame}
        onClick={onFrameClick}
        className="relative w-full cursor-crosshair select-none overflow-hidden bg-ink-2"
        style={{ aspectRatio: `${cover.width} / ${cover.height}` }}
      >
        <Image src={cover.url} alt={cover.alt} fill sizes="(min-width: 1024px) 60vw, 100vw" quality={80} className="pointer-events-none object-cover" draggable={false} />
        {points.map((p, i) => (
          <button
            key={p.key}
            type="button"
            data-marker
            aria-label={`Highlight ${i + 1}${p.label ? `: ${p.label}` : ""}. Use arrow keys to move.`}
            className={cn(
              "absolute flex size-8 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full text-xs font-medium shadow-[0_0_0_5px_rgb(185_154_101/0.25),0_6px_18px_rgb(0_0_0/0.5)] active:cursor-grabbing",
              selected === p.key ? "bg-bone text-ink" : "bg-gold text-ink",
            )}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { key: p.key, moved: false };
              setSelected(p.key);
            }}
            onPointerMove={(e) => {
              if (drag.current?.key !== p.key) return;
              drag.current.moved = true;
              update(p.key, toPercent(e.clientX, e.clientY));
            }}
            onPointerUp={() => { drag.current = null; }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 2 : 0.5;
              const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
              if (moves[e.key]) {
                e.preventDefault();
                update(p.key, { x: clamp(p.x + moves[e.key][0]), y: clamp(p.y + moves[e.key][1]) });
              } else if (e.key === "Delete" || e.key === "Backspace") {
                e.preventDefault();
                remove(p.key);
              }
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {points.length > 0 && (
        <ol className="space-y-4">
          {points.map((p, i) => (
            <li key={p.key} className={cn("grid gap-3 border p-4 sm:grid-cols-[2rem_1fr_2fr_auto] sm:items-start", selected === p.key ? "border-gold/60" : "border-line")} onFocus={() => setSelected(p.key)}>
              <span className="flex size-8 items-center justify-center rounded-full bg-gold text-xs text-ink" aria-hidden>{i + 1}</span>
              <div>
                <label htmlFor={`hl-label-${p.key}`} className="sr-only">Highlight {i + 1} title</label>
                <input id={`hl-label-${p.key}`} value={p.label} maxLength={40} placeholder="Title, e.g. Head & eye" onChange={(e) => update(p.key, { label: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor={`hl-detail-${p.key}`} className="sr-only">Highlight {i + 1} detail</label>
                <textarea id={`hl-detail-${p.key}`} value={p.detail} maxLength={240} rows={2} placeholder="One or two sentences" onChange={(e) => update(p.key, { detail: e.target.value })} className={inputClass} />
              </div>
              <button type="button" onClick={() => remove(p.key)} className="flex size-10 items-center justify-center text-mute hover:text-red-300" aria-label={`Remove highlight ${i + 1}`}>
                <Trash2 className="size-4" strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="button" size="sm" onClick={save} disabled={pending || !dirty}>{pending ? "Saving…" : "Save highlights"}</Button>
        <span aria-live="polite" className="text-sm">
          {message ? <span className={message.ok ? "text-gold" : "text-red-300"}>{message.text}</span> : dirty ? <span className="text-mute">Unsaved changes</span> : null}
        </span>
      </div>
    </div>
  );
}
