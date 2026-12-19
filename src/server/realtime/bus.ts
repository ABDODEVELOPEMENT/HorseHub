import "server-only";
import { EventEmitter } from "node:events";
import pg from "pg";
import { db } from "@/lib/db";
import { logger } from "../logger";
import { reportError } from "../report-error";
import type { RealtimeEvent } from "./events";

/**
 * Carries events from the request that caused them to the open streams of the
 * members concerned.
 *  - memory:   one process; the default, and all that `prisma dev` supports.
 *  - postgres: LISTEN/NOTIFY, so several server processes share events. Needs a
 *              direct connection (DIRECT_DATABASE_URL) when DATABASE_URL is a
 *              transaction pooler.
 */
const CHANNEL = "horsehub_events";
/** NOTIFY payloads must stay under 8,000 bytes. */
const MAX_RECIPIENTS = 100;

type Envelope = { to: string[]; event: RealtimeEvent };
type Listener = (event: RealtimeEvent) => void;

type State = { emitter: EventEmitter; listening?: Promise<void>; stopped: boolean; client?: pg.Client };
const store = globalThis as unknown as { horsehubBus?: State };
const state = (store.horsehubBus ??= { emitter: new EventEmitter().setMaxListeners(0), stopped: false });

export const realtimeDriver = (): "memory" | "postgres" => (process.env.REALTIME_DRIVER === "postgres" ? "postgres" : "memory");

function dispatch({ to, event }: Envelope) {
  for (const userId of to) state.emitter.emit(`user:${userId}`, event);
}

/** Prisma-only settings in the URL would make the pg driver fail. */
function directUrl(): string {
  const url = new URL(process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || "");
  for (const key of ["schema", "connection_limit", "pool_timeout", "pgbouncer", "socket_timeout"]) url.searchParams.delete(key);
  return url.toString();
}

/** Connects once per process and reconnects with a growing pause (1 s up to 30 s). */
function listen(attempt = 0): Promise<void> {
  const connectionString = directUrl();
  const client = new pg.Client({ connectionString, application_name: "horsehub-realtime", keepAlive: true });
  let lost = false;
  const retry = (err?: unknown) => {
    if (lost || state.stopped) return;
    lost = true;
    state.client = undefined;
    const delay = Math.min(30_000, 1000 * 2 ** attempt);
    logger.warn("realtime listener disconnected", { retryInMs: delay, reason: err instanceof Error ? err.message : undefined });
    client.end().catch(() => {});
    setTimeout(() => {
      state.listening = listen(attempt + 1);
    }, delay).unref();
  };
  client.on("error", retry);
  client.on("end", () => retry());
  client.on("notification", (n) => {
    try {
      dispatch(JSON.parse(n.payload ?? "") as Envelope);
    } catch (err) {
      void reportError("realtime", err);
    }
  });
  return client
    .connect()
    .then(() => client.query(`LISTEN ${CHANNEL}`))
    .then(() => {
      state.client = client;
      // Events sent while the connection was down are gone, so ask every open page to reload its data.
      if (attempt > 0) state.emitter.emit("all", { type: "resync" } satisfies RealtimeEvent);
      attempt = 0;
    })
    .catch(retry);
}

/** Calls `listener` for every event addressed to the member. Returns the unsubscribe function. */
export async function subscribe(userId: string, listener: Listener): Promise<() => void> {
  if (realtimeDriver() === "postgres") await (state.listening ??= listen());
  state.emitter.on(`user:${userId}`, listener);
  state.emitter.on("all", listener);
  return () => {
    state.emitter.off(`user:${userId}`, listener);
    state.emitter.off("all", listener);
  };
}

/** Best effort: the data is already saved, so a failure here only delays what the other side sees. */
export async function publish(userIds: string[], event: RealtimeEvent): Promise<void> {
  const to = [...new Set(userIds)].slice(0, MAX_RECIPIENTS);
  if (to.length === 0) return;
  try {
    if (realtimeDriver() === "postgres") await db.$executeRaw`SELECT pg_notify(${CHANNEL}, ${JSON.stringify({ to, event } satisfies Envelope)})`;
    else dispatch({ to, event });
  } catch (err) {
    await reportError("realtime", err);
  }
}

/** For tests and shutdown. */
export async function closeBus() {
  state.stopped = true;
  await state.client?.end().catch(() => {});
  state.client = undefined;
  state.listening = undefined;
  state.stopped = false;
}
