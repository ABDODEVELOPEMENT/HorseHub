import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { rateLimited } from "../errors";
import { metrics } from "../metrics";

/**
 * Fixed-window rate limits in PostgreSQL, so every server process shares them.
 * One upsert per check is atomic: two simultaneous requests can't both take the
 * last slot. See docs/adr/0004 for why this isn't Redis.
 */
const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const POLICIES = {
  /** Wrong passwords for one account from one address. */
  "login:account-ip": { limit: 10, windowSec: 15 * MINUTE },
  /** Wrong passwords for one account from anywhere. High, so an attacker can't easily lock a member out. */
  "login:account": { limit: 50, windowSec: HOUR },
  /** Wrong passwords from one address, over all accounts (password spraying). */
  "login:ip": { limit: 60, windowSec: 15 * MINUTE },
  "register:ip": { limit: 10, windowSec: HOUR },
  "password-reset:account": { limit: 3, windowSec: HOUR },
  "password-reset:ip": { limit: 20, windowSec: HOUR },
  "reauthenticate:user": { limit: 10, windowSec: 15 * MINUTE },
  "contact:ip": { limit: 10, windowSec: HOUR },
  "view:ip": { limit: 120, windowSec: 10 * MINUTE },
  "upload:user": { limit: 120, windowSec: 10 * MINUTE },
  "api:ip": { limit: 300, windowSec: 5 * MINUTE },
  "api:user": { limit: 600, windowSec: 5 * MINUTE },
} as const;

export type PolicyName = keyof typeof POLICIES;
export type LimitState = { allowed: boolean; remaining: number; retryAfterSec: number };

/** Subjects (emails, addresses) are hashed, so the table holds no personal data. */
const keyOf = (policy: PolicyName, subject: string) => `${policy}:${createHash("sha256").update(subject).digest("base64url").slice(0, 32)}`;

function stateOf(policy: PolicyName, count: number, resetAt: Date, now: Date): LimitState {
  const { limit } = POLICIES[policy];
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfterSec: Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 1000)) };
}

/** Counts one use. `allowed` is false once the limit has been passed. */
export async function hit(policy: PolicyName, subject: string, now = new Date()): Promise<LimitState> {
  const resetAt = new Date(now.getTime() + POLICIES[policy].windowSec * 1000);
  const [row] = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimit" AS r ("key", "count", "resetAt") VALUES (${keyOf(policy, subject)}, 1, ${resetAt.toISOString()}::timestamp)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."resetAt" <= ${now.toISOString()}::timestamp THEN 1 ELSE r."count" + 1 END,
      "resetAt" = CASE WHEN r."resetAt" <= ${now.toISOString()}::timestamp THEN EXCLUDED."resetAt" ELSE r."resetAt" END
    RETURNING "count", "resetAt"`;
  const state = stateOf(policy, row.count, row.resetAt, now);
  if (!state.allowed) metrics.rateLimited.inc({ policy });
  return state;
}

/** Whether the limit is already used up, without counting. */
export async function peek(policy: PolicyName, subject: string, now = new Date()): Promise<LimitState> {
  const row = await db.rateLimit.findUnique({ where: { key: keyOf(policy, subject) } });
  if (!row || row.resetAt <= now) return { allowed: true, remaining: POLICIES[policy].limit, retryAfterSec: 0 };
  return stateOf(policy, row.count + 1, row.resetAt, now);
}

export async function clear(policy: PolicyName, subject: string) {
  await db.rateLimit.deleteMany({ where: { key: keyOf(policy, subject) } });
}

/** Counts one use and throws RATE_LIMITED when there are too many. */
export async function enforce(policy: PolicyName, subject: string | null | undefined, message = "Too many requests. Please wait a moment and try again.") {
  if (!subject) return;
  const state = await hit(policy, subject);
  if (!state.allowed) throw rateLimited(message, state.retryAfterSec);
}
