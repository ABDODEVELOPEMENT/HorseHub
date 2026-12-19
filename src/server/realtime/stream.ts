import "server-only";
import type { Actor } from "../authz";
import { rateLimited } from "../errors";
import { metrics } from "../metrics";
import { reportError } from "../report-error";
import { sessionState } from "../services/accounts";
import { markDelivered } from "../services/messaging";
import { subscribe } from "./bus";
import type { RealtimeEvent } from "./events";

const HEARTBEAT_MS = 25_000;
const RECHECK_MS = 60_000;
/** Browsers reconnect by themselves, so a limited lifetime costs nothing and frees forgotten connections. */
const LIFETIME_MS = 15 * 60_000;
const MAX_PER_MEMBER = 10;

type Store = { perMember: Map<string, number>; closers: Set<() => void> };
const globalStore = globalThis as unknown as { horsehubStreams?: Store };
const store = (globalStore.horsehubStreams ??= { perMember: new Map(), closers: new Set() });

/** Ends every open stream, so the server can stop without waiting for them. */
export const closeStreams = () => store.closers.forEach((close) => close());

/** A Server-Sent Events response carrying the member's events until they leave, are signed out, or time is up. */
export async function openEventStream(actor: Actor, signal: AbortSignal): Promise<Response> {
  const open = store.perMember.get(actor.id) ?? 0;
  if (open >= MAX_PER_MEMBER) throw rateLimited("Too many open connections for this account.", 30);
  const session = await sessionState(actor.id);

  const encoder = new TextEncoder();
  let close = () => {};
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const timers: NodeJS.Timeout[] = [];
      let unsubscribe = () => {};
      let closed = false;
      const write = (text: string) => {
        if (!closed) controller.enqueue(encoder.encode(text));
      };
      const send = (event: RealtimeEvent) => write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);

      store.perMember.set(actor.id, open + 1);
      metrics.streams.inc();
      close = () => {
        if (closed) return;
        closed = true;
        timers.forEach(clearTimeout);
        unsubscribe();
        store.closers.delete(close);
        const left = (store.perMember.get(actor.id) ?? 1) - 1;
        if (left > 0) store.perMember.set(actor.id, left);
        else store.perMember.delete(actor.id);
        metrics.streams.dec();
        try {
          controller.close();
        } catch {
          // The browser already closed it.
        }
      };
      store.closers.add(close);
      signal.addEventListener("abort", close, { once: true });
      if (signal.aborted) return close();

      const onEvent = (event: RealtimeEvent) => {
        send(event);
        if (event.type === "session.ended") close();
        if (event.type === "message.created" && event.senderId !== actor.id) {
          markDelivered(actor.id, event.conversationId).catch((err) => reportError("realtime", err));
        }
      };
      const recheck = async () => {
        try {
          const now = await sessionState(actor.id);
          if (!now || now.sessionVersion !== session?.sessionVersion) onEvent({ type: "session.ended" });
        } catch {
          // The database may be restarting; the next check decides.
        }
      };

      try {
        unsubscribe = await subscribe(actor.id, onEvent);
        if (closed) return unsubscribe();
        // Subscribed first, then told to load: nothing that happens in between can be missed.
        write("retry: 3000\n\n");
        send({ type: "resync" });
        timers.push(setInterval(() => write(": ping\n\n"), HEARTBEAT_MS), setInterval(recheck, RECHECK_MS), setTimeout(close, LIFETIME_MS));
        await markDelivered(actor.id);
      } catch (err) {
        await reportError("realtime", err);
        close();
      }
    },
    cancel: () => close(),
  });

  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}
