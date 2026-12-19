import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import * as email from "@/lib/integrations/email";
import { changePassword, becomeSeller, registerAccount, requestPasswordReset, resetPassword, revokeSessions, sessionState, verifyCredentials } from "@/server/services/accounts";
import { POLICIES } from "@/server/services/rate-limit";
import { failure, makeUser, SUSPENDED } from "../support/factory";

// Hashing at full strength would take most of the run. The requested strength is still checked.
const costs: number[] = [];
vi.mock("bcryptjs", async (original) => {
  const real = (await original<{ default: typeof import("bcryptjs") }>()).default;
  return { default: { ...real, hash: (value: string, cost: number) => (costs.push(cost), real.hash(value, 4)) } };
});

const PASSWORD = "correct-horse-battery-1";
const form = (address: string, extra = {}) => ({ name: "New Member", email: address, password: PASSWORD, confirmPassword: PASSWORD, accountType: "BUYER", acceptTerms: true, ...extra });
const register = async (address: string, extra = {}) => {
  await registerAccount(form(address, extra), null);
  return db.user.findUniqueOrThrow({ where: { email: address } });
};
const login = (address: string, password = PASSWORD, ip: string | null = "203.0.113.1") => verifyCredentials({ email: address, password }, ip);

let sent: { to: string; text: string }[] = [];
beforeEach(async () => {
  sent = [];
  await db.rateLimit.deleteMany();
  vi.spyOn(email, "sendEmail").mockImplementation(async (m) => {
    sent.push(m);
    return { ok: true };
  });
});

describe("registration", () => {
  it("stores a hash, never the password, and normalises the email", async () => {
    await registerAccount(form("  Mixed@Case.Test "), null);
    const user = await db.user.findUniqueOrThrow({ where: { email: "mixed@case.test" } });
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(Math.min(...costs)).toBe(12);
    expect(JSON.stringify(user)).not.toContain(PASSWORD);
  });

  it("can't be used to become staff", async () => {
    expect(await failure(registerAccount(form("sneaky@test.local", { accountType: "ADMIN" }), null))).toBe("VALIDATION");
    const user = await register("extra@test.local", { role: "ADMIN", status: "ACTIVE", verificationStatus: "VERIFIED" });
    expect(user).toMatchObject({ role: "BUYER", verificationStatus: "UNVERIFIED" });
  });

  it("refuses a second account with the same email, also when both arrive together", async () => {
    const results = await Promise.all([1, 2, 3].map(() => failure(registerAccount(form("twice@test.local"), null))));
    expect(results.sort()).toEqual(["CONFLICT", "CONFLICT", "no error"]);
    expect(await db.user.count({ where: { email: "twice@test.local" } })).toBe(1);
  });

  it("limits how many accounts one address can create", async () => {
    const { limit } = POLICIES["register:ip"];
    await Promise.all(Array.from({ length: limit }, (_, i) => registerAccount(form(`bulk${i}@test.local`), "198.51.100.7")));
    expect(await failure(registerAccount(form("bulk-last@test.local"), "198.51.100.7"))).toBe("RATE_LIMITED");
    expect(await failure(registerAccount(form("elsewhere@test.local"), "198.51.100.8"))).toBe("no error");
  }, 60_000);
});

describe("signing in", () => {
  it("accepts the right password and answers the same for a wrong one and an unknown email", async () => {
    await register("login@test.local");
    expect(await login("LOGIN@test.local")).toMatchObject({ ok: true });
    expect(await login("login@test.local", "wrong-password-1")).toEqual({ ok: false, reason: "invalid" });
    expect(await login("nobody@test.local", "wrong-password-1")).toEqual({ ok: false, reason: "invalid" });
    expect(await verifyCredentials({ email: { not: "a string" }, password: 1 }, null)).toEqual({ ok: false, reason: "invalid" });
  });

  it("blocks guessing from one address without locking the member out elsewhere", async () => {
    await register("guessed@test.local");
    const { limit } = POLICIES["login:account-ip"];
    for (let i = 0; i < limit; i++) await login("guessed@test.local", `guess-${i}-a`, "198.51.100.9");
    expect(await login("guessed@test.local", PASSWORD, "198.51.100.9")).toEqual({ ok: false, reason: "blocked" });
    expect(await login("guessed@test.local", PASSWORD, "198.51.100.10")).toMatchObject({ ok: true });
  }, 60_000);

  it("treats an unknown email exactly like a known one when blocking", async () => {
    for (let i = 0; i < POLICIES["login:account-ip"].limit; i++) await login("ghost@test.local", "wrong-password-1", "198.51.100.11");
    expect(await login("ghost@test.local", "wrong-password-1", "198.51.100.11")).toEqual({ ok: false, reason: "blocked" });
  }, 60_000);

  it("tells a suspended member why, but only after the right password", async () => {
    const user = await register("suspended@test.local");
    await db.user.update({ where: { id: user.id }, data: SUSPENDED });
    expect(await login("suspended@test.local", "wrong-password-1")).toEqual({ ok: false, reason: "invalid" });
    expect(await login("suspended@test.local")).toEqual({ ok: false, reason: "suspended" });
    expect(await sessionState(user.id)).toBeNull();
  });

  it("records the attempts without storing the address or the password", async () => {
    const user = await register("audited@test.local");
    await login("audited@test.local", "wrong-password-1");
    await login("audited@test.local");
    const events = await db.auditEvent.findMany({ where: { targetId: user.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.action)).toEqual(["auth.registered", "auth.login.failed", "auth.login.succeeded"]);
    expect(JSON.stringify(events)).not.toMatch(/203\.0\.113|wrong-password|audited@/);
  });
});

describe("password reset", () => {
  const tokenFrom = (text: string) => /token=([a-f0-9]{64})/.exec(text)![1];

  it("gives the same answer for unknown and suspended accounts, and sends nothing", async () => {
    await register("real@test.local");
    await makeUser("BUYER", { email: "blocked@test.local", ...SUSPENDED });
    const answers = await Promise.all(["real@test.local", "nobody2@test.local", "blocked@test.local"].map((e) => requestPasswordReset({ email: e }, null)));
    expect(new Set(answers.map((a) => a.message)).size).toBe(1);
    expect(sent.map((m) => m.to)).toEqual(["real@test.local"]);
  });

  it("sends at most three links an hour to one inbox", async () => {
    await register("flooded@test.local");
    for (let i = 0; i < 5; i++) await requestPasswordReset({ email: "flooded@test.local" }, null);
    expect(sent).toHaveLength(3);
  });

  it("works once, ends every session and stores only a hash of the link", async () => {
    const user = await register("forgot@test.local");
    await requestPasswordReset({ email: "forgot@test.local" }, null);
    const token = tokenFrom(sent[0].text);
    expect(await db.passwordResetToken.count({ where: { tokenHash: token } })).toBe(0);

    const attempt = (password: string) => failure(resetPassword({ token, password, confirmPassword: password }));
    const results = await Promise.all([attempt("brand-new-password-1"), attempt("brand-new-password-2")]);
    expect(results.sort()).toEqual(["VALIDATION", "no error"]);
    expect(await attempt("brand-new-password-3")).toBe("VALIDATION");
    expect(await login("forgot@test.local")).toMatchObject({ ok: false });
    expect((await sessionState(user.id))!.sessionVersion).toBe(user.sessionVersion + 1);
    expect(await db.notification.count({ where: { userId: user.id, type: "SECURITY" } })).toBe(1);
  });

  it("refuses an expired link", async () => {
    const user = await register("late@test.local");
    await requestPasswordReset({ email: "late@test.local" }, null);
    await db.passwordResetToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const password = "brand-new-password-1";
    expect(await failure(resetPassword({ token: tokenFrom(sent[0].text), password, confirmPassword: password }))).toBe("VALIDATION");
  });
});

describe("changing the password and ending sessions", () => {
  const actorFor = async (address: string) => {
    const { id } = await register(address);
    return db.user.findUniqueOrThrow({ where: { id }, select: { id: true, name: true, email: true, role: true, slug: true, verificationStatus: true } });
  };

  it("needs the current password", async () => {
    const actor = await actorFor("change@test.local");
    const next = "another-password-2";
    expect(await failure(changePassword(actor, { currentPassword: "not-it-at-all-1", password: next, confirmPassword: next }))).toBe("VALIDATION");
    expect(await failure(revokeSessions(actor, "not-it-at-all-1"))).toBe("VALIDATION");
    const before = (await sessionState(actor.id))!.sessionVersion;
    await changePassword(actor, { currentPassword: PASSWORD, password: next, confirmPassword: next });
    expect(await login("change@test.local", next)).toMatchObject({ ok: true });
    await revokeSessions(actor, next);
    expect((await sessionState(actor.id))!.sessionVersion).toBe(before + 2);
  });

  it("stops guessing the current password from an open session", async () => {
    const actor = await actorFor("openlaptop@test.local");
    for (let i = 0; i < POLICIES["reauthenticate:user"].limit; i++) await failure(revokeSessions(actor, "not-it-at-all-1"));
    expect(await failure(revokeSessions(actor, PASSWORD))).toBe("RATE_LIMITED");
  }, 60_000);
});

it("a buyer becomes a seller once; staff keep their role", async () => {
  const buyer = await makeUser("BUYER");
  await becomeSeller(buyer);
  expect(await db.user.findUniqueOrThrow({ where: { id: buyer.id } })).toMatchObject({ role: "SELLER", slug: expect.stringMatching(/^test-buyer/) });
  const staff = await makeUser("ADMIN");
  await becomeSeller(staff);
  expect((await db.user.findUniqueOrThrow({ where: { id: staff.id } })).role).toBe("ADMIN");
});
