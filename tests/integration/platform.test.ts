import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import * as email from "@/lib/integrations/email";
import { withRequestContext } from "@/server/context";
import { enqueue, runDueJobs } from "@/server/jobs/queue";
import { audit, listAuditEvents, recentAccountActivity } from "@/server/services/audit";
import { clear, hit, peek, POLICIES } from "@/server/services/rate-limit";
import { checkReadiness, databaseOverview } from "@/server/health";
import { makeUser } from "../support/factory";

describe("rate limits", () => {
  it("count simultaneous requests correctly", async () => {
    const { limit } = POLICIES["contact:ip"];
    const states = await Promise.all(Array.from({ length: limit * 2 }, () => hit("contact:ip", "burst")));
    expect(states.filter((s) => s.allowed)).toHaveLength(limit);
  });

  it("start again after the window, and after a successful sign-in", async () => {
    const start = new Date();
    for (let i = 0; i <= POLICIES["contact:ip"].limit; i++) await hit("contact:ip", "window", start);
    expect((await peek("contact:ip", "window", start)).allowed).toBe(false);
    const later = new Date(start.getTime() + POLICIES["contact:ip"].windowSec * 1000 + 1);
    expect((await peek("contact:ip", "window", later)).allowed).toBe(true);
    expect((await hit("contact:ip", "window", later)).remaining).toBe(POLICIES["contact:ip"].limit - 1);
    await clear("contact:ip", "window");
    expect((await peek("contact:ip", "window", later)).remaining).toBe(POLICIES["contact:ip"].limit);
  });

  it("store no readable subject", async () => {
    await hit("login:account", "private@person.test");
    expect(JSON.stringify(await db.rateLimit.findMany())).not.toContain("private");
  });
});

describe("background jobs", () => {
  const message = (tag: string) => ({ to: `${tag}@jobs.test`, subject: "Hello", text: "Body" });
  const deliver = vi.spyOn(email, "sendEmail");
  beforeEach(async () => {
    await db.job.deleteMany();
    deliver.mockReset().mockResolvedValue({ ok: true });
  });

  it("run once, even with several workers, and forget their content afterwards", async () => {
    for (let i = 0; i < 20; i++) await enqueue("email.send", message(`m${i}`));
    const counts = await Promise.all([runDueJobs(), runDueJobs(), runDueJobs()]);
    expect(counts.reduce((a, b) => a + b)).toBe(20);
    expect(deliver).toHaveBeenCalledTimes(20);
    expect(new Set(deliver.mock.calls.map(([m]) => m.to)).size).toBe(20);
    expect(JSON.stringify(await db.job.findMany())).not.toContain("jobs.test");
  });

  it("are retried with a pause and given up after the last attempt", async () => {
    deliver.mockResolvedValue({ ok: false, reason: "send_failed" });
    await enqueue("email.send", message("retry"));
    let now = new Date();
    expect(await runDueJobs({ now: () => now })).toBe(1);
    const waiting = await db.job.findFirstOrThrow();
    expect(waiting).toMatchObject({ status: "QUEUED", attempts: 1, lastError: expect.stringContaining("did not accept") });
    expect(await runDueJobs({ now: () => now })).toBe(0);
    for (let i = 1; i < waiting.maxAttempts; i++) {
      now = new Date(now.getTime() + 3_600_000);
      await runDueJobs({ now: () => now });
    }
    expect(await db.job.findFirstOrThrow()).toMatchObject({ status: "FAILED", attempts: waiting.maxAttempts });
  });

  it("are picked up again when their worker died", async () => {
    await enqueue("email.send", message("orphan"));
    await db.job.updateMany({ data: { status: "RUNNING", attempts: 1, lockedAt: new Date(Date.now() - 60_000) } });
    expect(await runDueJobs()).toBe(0);
    await db.job.updateMany({ data: { lockedAt: new Date(Date.now() - 6 * 60_000) } });
    expect(await runDueJobs()).toBe(1);
  });

  it("roll back with the change that queued them, and are queued once per key", async () => {
    await db.$transaction(async (tx) => {
      await enqueue("email.send", message("rolled-back"), { tx });
      throw new Error("undo");
    }).catch(() => {});
    await Promise.all([1, 2, 3].map(() => enqueue("maintenance.cleanup", {}, { dedupeKey: "cleanup:test" })));
    expect(await db.job.count()).toBe(1);
  });

  it("clean up old rows and keep recent ones", async () => {
    const user = await makeUser();
    const old = new Date(Date.now() - 400 * 86_400_000);
    await db.auditEvent.createMany({ data: [{ action: "old", createdAt: old }, { action: "recent" }] });
    await db.notification.createMany({ data: [{ userId: user.id, type: "SECURITY", title: "old", body: "x", readAt: old }, { userId: user.id, type: "SECURITY", title: "unread", body: "x", createdAt: old }] });
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: randomBytes(8).toString("hex"), expiresAt: old } });
    await enqueue("maintenance.cleanup", {});
    await runDueJobs();
    expect(await db.job.findFirstOrThrow()).toMatchObject({ status: "DONE" });
    expect(await db.auditEvent.findMany({ where: { action: { in: ["old", "recent"] } } })).toMatchObject([{ action: "recent" }]);
    expect(await db.notification.findMany({ where: { userId: user.id } })).toMatchObject([{ title: "unread" }]);
    expect(await db.passwordResetToken.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("audit log", () => {
  it("can't be edited or deleted through the application's connection", async () => {
    await audit({ action: "report.filed" });
    const { id } = await db.auditEvent.findFirstOrThrow({ where: { action: "report.filed" } });
    await expect(db.auditEvent.update({ where: { id }, data: { action: "changed" } })).rejects.toThrow();
    await expect(db.auditEvent.delete({ where: { id } })).rejects.toThrow();
    await expect(db.$executeRaw`TRUNCATE "AuditEvent"`).rejects.toThrow();
    expect(await db.auditEvent.count({ where: { id, action: "report.filed" } })).toBe(1);
  });

  it("records the request, and shows members only their own account events", async () => {
    const [user, other] = await Promise.all([makeUser(), makeUser()]);
    await withRequestContext({ requestId: "request-1234", ipHash: "hash", userAgent: "Agent" }, () => audit({ action: "auth.login.succeeded", actorId: user.id, target: { type: "user", id: user.id } }));
    await audit({ action: "member.suspended", actorId: other.id, target: { type: "user", id: user.id } });
    expect((await listAuditEvents({ accountId: user.id, page: 1 })).events).toHaveLength(2);
    expect((await listAuditEvents({ accountId: user.id, action: "auth.login.succeeded", page: 1 })).events[0]).toMatchObject({ requestId: "request-1234", ipHash: "hash", actor: { id: user.id } });
    expect((await recentAccountActivity(user.id)).map((e) => e.action)).toEqual(["auth.login.succeeded"]);
    expect(await recentAccountActivity(other.id)).toEqual([]);
  });
});

it("health information comes from the database", async () => {
  expect(await checkReadiness()).toMatchObject({ ready: true });
  const overview = await databaseOverview();
  expect(overview.tables.length).toBeGreaterThan(0);
  expect(overview.bytes).toBeGreaterThan(0);
});
