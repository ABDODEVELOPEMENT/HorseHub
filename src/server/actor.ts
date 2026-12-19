import "server-only";
import { cache } from "react";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { authorize, type Actor, type Permission } from "./authz";
import { AppError } from "./errors";
import { audit } from "./services/audit";

/**
 * The signed-in account, read from the database so a suspension or role change
 * applies at once. Null when signed out or suspended. While a page renders,
 * `cache` shares one lookup between the header, the layout and the page; server
 * actions and route handlers always read it again.
 */
export const currentAccount = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, status: true, slug: true, verificationStatus: true, countryId: true, createdAt: true },
  });
  return user?.status === "ACTIVE" ? user : null;
});

export const currentActor = (): Promise<Actor | null> => currentAccount();

/** The current account if it holds the permission. Refusals for signed-in members are audited. */
export async function requireActor(permission: Permission, signInMessage?: string): Promise<Actor> {
  const actor = await currentActor();
  try {
    return authorize(actor, permission, signInMessage);
  } catch (err) {
    if (actor && err instanceof AppError && err.code === "FORBIDDEN") {
      await audit({ action: "access.denied", actorId: actor.id, metadata: { permission } });
    }
    throw err;
  }
}
