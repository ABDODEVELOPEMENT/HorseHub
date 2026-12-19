import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { E2E_BASE_DOMAIN, E2E_DOMAIN } from "./env";

export const db = new PrismaClient();

/** Removes everything this run created. */
export const cleanup = () => remove({ email: { endsWith: `@${E2E_DOMAIN}` } });

/** Removes what an interrupted run left behind. The age limit protects a run that is still going. */
export const cleanupStale = () =>
  remove({
    OR: [{ email: { endsWith: `@${E2E_BASE_DOMAIN}` } }, { email: { endsWith: `.${E2E_BASE_DOMAIN}` } }],
    createdAt: { lt: new Date(Date.now() - 60 * 60 * 1000) },
  });

/** Deletes the accounts with their files and the rows that don't cascade. */
async function remove(where: Prisma.UserWhereInput) {
  const users = await db.user.findMany({ where, select: { id: true } });
  const ids = users.map((u) => u.id);
  if (ids.length === 0) return 0;

  const [horses, items] = await Promise.all([
    db.horse.findMany({ where: { sellerId: { in: ids } }, select: { id: true } }),
    db.equipment.findMany({ where: { sellerId: { in: ids } }, select: { id: true } }),
  ]);
  for (const [scope, rows] of [["horses", horses], ["equipment", items]] as const) {
    for (const r of rows) fs.rmSync(path.join(process.cwd(), "public", "uploads", scope, r.id), { recursive: true, force: true });
  }
  // Rows that point at e2e accounts with SET NULL would otherwise outlive them.
  await db.report.deleteMany({ where: { OR: [{ reporterId: { in: ids } }, { resolvedById: { in: ids } }] } });
  await db.adminAction.deleteMany({ where: { actorId: { in: ids } } });
  await db.listingReview.deleteMany({ where: { reviewerId: { in: ids } } });
  // The audit log refuses deletes unless a transaction asks for maintenance mode.
  await db.$transaction([
    db.$executeRaw`SELECT set_config('horsehub.audit_maintenance', 'on', true)`,
    db.auditEvent.deleteMany({ where: { OR: [{ actorId: { in: ids } }, { targetId: { in: [...ids, ...horses.map((h) => h.id), ...items.map((i) => i.id)] } }] } }),
  ]);
  await db.user.deleteMany({ where: { id: { in: ids } } });
  return ids.length;
}
