import "server-only";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/integrations/email";
import { logger } from "../logger";

export type JobPayloads = {
  "email.send": { to: string; subject: string; text: string };
  "maintenance.cleanup": Record<string, never>;
};
export type JobType = keyof JobPayloads;

const DAY_MS = 86_400_000;
export const RETENTION_DAYS = { audit: 365, jobs: 7, failedJobs: 30, readNotifications: 180 } as const;

export const JOB_HANDLERS: { [T in JobType]: (payload: JobPayloads[T]) => Promise<void> } = {
  "email.send": async (message) => {
    const result = await sendEmail(message);
    // Not configured is a setting, not a fault: retrying wouldn't help.
    if (!result.ok && result.reason === "send_failed") throw new Error("The email provider did not accept the message");
  },

  "maintenance.cleanup": async () => {
    const before = (days: number) => new Date(Date.now() - days * DAY_MS);
    const [limits, tokens, jobs, notifications] = await Promise.all([
      db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }),
      db.passwordResetToken.deleteMany({ where: { expiresAt: { lt: before(1) } } }),
      db.job.deleteMany({ where: { OR: [{ status: "DONE", finishedAt: { lt: before(RETENTION_DAYS.jobs) } }, { status: "FAILED", finishedAt: { lt: before(RETENTION_DAYS.failedJobs) } }] } }),
      db.notification.deleteMany({ where: { readAt: { lt: before(RETENTION_DAYS.readNotifications) } } }),
    ]);
    // The audit table refuses deletes unless this transaction-local switch is on.
    const [, audit] = await db.$transaction([
      db.$queryRaw`SELECT set_config('horsehub.audit_maintenance', 'on', true)`,
      db.auditEvent.deleteMany({ where: { createdAt: { lt: before(RETENTION_DAYS.audit) } } }),
    ]);
    logger.info("clean-up finished", { limits: limits.count, resetLinks: tokens.count, jobs: jobs.count, notifications: notifications.count, auditEvents: audit.count });
  },
};
