import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "../authz";
import { publish } from "../realtime/bus";

export type NewNotification = { userId: string; type: NotificationType; title: string; body: string; href?: string };

/** Saves the notification in the caller's transaction. Call `announce` once that has committed. */
export const createNotification = (tx: Prisma.TransactionClient, n: NewNotification) => tx.notification.create({ data: n, select: { id: true, userId: true } });

export const announce = (n: { id: string; userId: string }) => publish([n.userId], { type: "notification.created", notificationId: n.id });

export async function notify(n: NewNotification) {
  await announce(await createNotification(db, n));
}

export const unreadNotificationCount = (userId: string) => db.notification.count({ where: { userId, readAt: null } });

export async function listNotifications(actor: Actor, opts: { cursor?: string; limit: number }) {
  const rows = await db.notification.findMany({
    where: { userId: actor.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: opts.limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor, userId: actor.id }, skip: 1 } : {}),
    select: { id: true, type: true, title: true, body: true, href: true, readAt: true, createdAt: true },
  });
  const items = rows.slice(0, opts.limit);
  return { items, nextCursor: rows.length > opts.limit ? items.at(-1)!.id : null };
}

/** Marks the given notifications, or all of them, as read. Ids of other members' notifications match nothing. */
export async function markNotificationsRead(actor: Actor, ids?: string[]) {
  const { count } = await db.notification.updateMany({ where: { userId: actor.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) }, data: { readAt: new Date() } });
  if (count > 0) await publish([actor.id], { type: "notification.read" });
  return { updated: count, unread: await unreadNotificationCount(actor.id) };
}
