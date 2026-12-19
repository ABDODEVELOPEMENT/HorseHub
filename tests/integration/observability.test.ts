import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { RealtimeEvent } from "@/server/realtime/events";
import { closeBus, publish, subscribe } from "@/server/realtime/bus";
import { reportError } from "@/server/report-error";
import { startServer } from "@/server/startup";

const event = (unreadFor: string): RealtimeEvent => ({ type: "message.created", conversationId: unreadFor, messageId: "m1" }) as RealtimeEvent;

describe("live events through PostgreSQL", () => {
  beforeAll(() => vi.stubEnv("REALTIME_DRIVER", "postgres"));
  afterAll(async () => {
    await closeBus();
    vi.unstubAllEnvs();
  });

  it("reach the members they are addressed to, and nobody else", async () => {
    const alice: RealtimeEvent[] = [];
    const bob: RealtimeEvent[] = [];
    const stop = [await subscribe("alice", (e) => alice.push(e)), await subscribe("bob", (e) => bob.push(e))];
    await publish(["alice"], event("c1"));
    await vi.waitFor(() => expect(alice).toEqual([event("c1")]));
    expect(bob).toEqual([]);
    stop.forEach((off) => off());
    await publish(["alice"], event("c2"));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(alice).toHaveLength(1);
  });

  it("arrive from another server process", async () => {
    const seen: RealtimeEvent[] = [];
    const stop = await subscribe("carol", (e) => seen.push(e));
    const other = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await other.connect();
    await other.query("SELECT pg_notify('horsehub_events', $1)", [JSON.stringify({ to: ["carol"], event: event("c3") })]);
    await other.end();
    await vi.waitFor(() => expect(seen).toEqual([event("c3")]));
    stop();
  });

  it("reconnect after a lost connection and ask open pages to load their data again", async () => {
    const seen: RealtimeEvent[] = [];
    const stop = await subscribe("dave", (e) => seen.push(e));
    await db.$queryRaw`SELECT pg_terminate_backend(pid)::text FROM pg_stat_activity WHERE application_name = 'horsehub-realtime' AND datname = current_database()`;
    await vi.waitFor(() => expect(seen).toContainEqual({ type: "resync" }), { timeout: 10_000 });
    await publish(["dave"], event("c4"));
    await vi.waitFor(() => expect(seen).toContainEqual(event("c4")));
    stop();
  });
});

describe("error reporting", () => {
  let server: Server;
  const received: string[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        const body = Buffer.concat(chunks);
        received.push((req.headers["content-encoding"] === "gzip" ? gunzipSync(body) : body).toString("utf8"));
        res.end("{}");
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    vi.stubEnv("SENTRY_DSN", `http://key@127.0.0.1:${(server.address() as AddressInfo).port}/1`);
    vi.stubEnv("SENTRY_ENVIRONMENT", "test-run");
    vi.stubEnv("JOBS_WORKER", "off");
    await startServer();
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    server.close();
  });

  it("sends the error with its source and request id to the configured Sentry address", async () => {
    await reportError("action:submitListing", new Error("The shelf is empty"), { requestId: "req-42" });
    await vi.waitFor(() => expect(received.join("\n")).toContain("The shelf is empty"), { timeout: 10_000 });
    const sent = received.join("\n");
    expect(sent).toContain("action:submitListing");
    expect(sent).toContain("req-42");
    expect(sent).toContain("test-run");
  });

  it("sends no environment values", () => {
    const sent = received.join("\n");
    expect(sent).not.toContain(process.env.DATABASE_URL!);
    expect(sent).not.toContain(process.env.AUTH_SECRET!);
  });
});
