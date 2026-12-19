"use client";

import { createContext, Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { RealtimeEvent } from "@/server/realtime/events";

/**
 * Everything the browser knows about the signed-in member: saved listings,
 * unread counters and live events. Pages stay in the shared cache; this fills in
 * the personal parts with one request per page view.
 */
export type ListingKind = "horse" | "equipment";
type Saved = Record<ListingKind, ReadonlySet<string>>;
type Unread = { messages: number; notifications: number };
type MemberState = { ready: boolean; signedIn: boolean; saved: Saved; unread: Unread };
type Listener = (event: RealtimeEvent) => void;

type MemberContext = MemberState & {
  isSaved: (kind: ListingKind, id: string) => boolean;
  setSaved: (kind: ListingKind, id: string, saved: boolean) => void;
  /** Calls the listener for every live event. Returns the function that stops it. */
  onEvent: (listener: Listener) => () => void;
  reload: () => void;
};

const Context = createContext<MemberContext | null>(null);
export const useMember = () => use(Context);

const EVENT_TYPES: RealtimeEvent["type"][] = ["message.created", "message.receipt", "notification.created", "notification.read", "resync", "session.ended"];
/** Several events often arrive together, for example when a seller opens a thread. */
const RELOAD_DELAY_MS = 250;

/**
 * Runs `onChange` on first load and after every navigation. The URL is request data, so the
 * read sits in its own Suspense boundary; the pages around it can still be prerendered.
 */
function OnNavigate({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  useEffect(() => onChange(), [pathname, onChange]);
  return null;
}

export function MemberProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MemberState>({ ready: false, signedIn: false, saved: { horse: new Set(), equipment: new Set() }, unread: { messages: 0, notifications: 0 } });
  const listeners = useRef(new Set<Listener>());
  const request = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Bumped on every local change, so a slower request can't undo a tap made meanwhile.
  const changes = useRef(0);

  const load = useCallback(() => {
    request.current?.abort();
    const ctrl = (request.current = new AbortController());
    const startedAt = changes.current;
    fetch("/api/v1/me", { signal: ctrl.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { data: { signedIn: boolean; favorites: { horses: string[]; equipment: string[] }; unread: Unread } } | null) => {
        if (!body) return;
        const { signedIn, favorites, unread } = body.data;
        setState((s) => ({
          ready: true, signedIn, unread,
          saved: changes.current === startedAt ? { horse: new Set(favorites.horses), equipment: new Set(favorites.equipment) } : s.saved,
        }));
      })
      .catch(() => {});
  }, []);

  const reload = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(load, RELOAD_DELAY_MS);
  }, [load]);

  // One connection per visible tab: browsers allow only six per site over HTTP/1.1.
  const { signedIn } = state;
  useEffect(() => {
    if (!signedIn) return;
    let source: EventSource | null = null;
    const receive = (e: MessageEvent<string>) => {
      const event = JSON.parse(e.data) as RealtimeEvent;
      if (event.type === "session.ended") {
        source?.close();
        source = null;
        // The next page load shows the sign-in page; what is being written here isn't lost.
        setState((s) => ({ ...s, signedIn: false, unread: { messages: 0, notifications: 0 } }));
      } else reload();
      listeners.current.forEach((listener) => listener(event));
    };
    const connect = () => {
      if (source || document.visibilityState === "hidden") return;
      source = new EventSource("/api/v1/events");
      for (const type of EVENT_TYPES) source.addEventListener(type, receive);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") return connect();
      source?.close();
      source = null;
    };
    connect();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      source?.close();
    };
  }, [signedIn, reload]);

  const setSaved = useCallback((kind: ListingKind, id: string, saved: boolean) => {
    changes.current += 1;
    setState((s) => {
      const next = new Set(s.saved[kind]);
      if (saved) next.add(id);
      else next.delete(id);
      return { ...s, saved: { ...s.saved, [kind]: next } };
    });
  }, []);

  const onEvent = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);

  const value = useMemo<MemberContext>(
    () => ({ ...state, isSaved: (kind, id) => state.saved[kind].has(id), setSaved, onEvent, reload }),
    [state, setSaved, onEvent, reload],
  );

  return (
    <Context value={value}>
      <Suspense fallback={null}>
        <OnNavigate onChange={load} />
      </Suspense>
      {children}
    </Context>
  );
}
