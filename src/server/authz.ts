import { forbidden, unauthenticated } from "./errors";

/**
 * Role-based access control. Roles map to permissions here and nowhere else.
 * Permissions say what kind of thing a member may do; which rows they may do it
 * to is decided by the query (`where: { id, sellerId: actor.id }`), so another
 * member's record looks exactly like one that doesn't exist.
 */
export type Role = "BUYER" | "SELLER" | "ADMIN";

/** The signed-in account, freshly read from the database for this request. */
export type Actor = {
  id: string;
  role: Role;
  name: string | null;
  email: string;
  slug: string | null;
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
};

const MEMBER = ["message:send", "favorite:manage", "report:file", "account:manage"] as const;
const SELLER = [...MEMBER, "listing:manage"] as const;
const ADMIN = [...SELLER, "listing:moderate", "member:manage", "report:handle", "audit:read", "system:read"] as const;

export type Permission = (typeof ADMIN)[number];

const GRANTS: Record<Role, readonly Permission[]> = { BUYER: MEMBER, SELLER, ADMIN };

export const can = (actor: Pick<Actor, "role"> | null, permission: Permission): boolean => !!actor && (GRANTS[actor.role]?.includes(permission) ?? false);

const STAFF_ONLY = new Set<Permission>(["listing:moderate", "member:manage", "report:handle", "audit:read", "system:read"]);

/** Throws unless the account holds the permission. Returns it, narrowed to non-null. */
export function authorize(actor: Actor | null, permission: Permission, signInMessage?: string): Actor {
  if (!actor) throw unauthenticated(signInMessage);
  if (can(actor, permission)) return actor;
  throw forbidden(STAFF_ONLY.has(permission) ? "Only HorseHub staff can do this. Please sign in again." : "You need a seller account to do this.");
}
