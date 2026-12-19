"use server";

import { revalidatePath } from "next/cache";
import type { AdminResult } from "@/app/(site)/admin/listings/actions";
import { runAction } from "@/server/action";
import { requireActor } from "@/server/actor";
import type { Actor } from "@/server/authz";
import { refreshSellers } from "@/server/cache";
import { changeRole, reactivateMember, sendResetLink, suspendMember } from "@/server/services/members";

type Outcome = { userId: string; message: string; changed: boolean };

/** Public pages show sellers' names, badges and listings, so they refresh after an account change. */
function staffAction(name: string, fn: (staff: Actor) => Promise<Outcome>, opts: { refreshPublic: boolean }): Promise<AdminResult> {
  return runAction(name, async () => {
    const { userId, message, changed } = await fn(await requireActor("member:manage"));
    if (changed) {
      if (opts.refreshPublic) refreshSellers();
      revalidatePath(`/admin/users/${userId}`);
    }
    return { message };
  });
}

export async function changeUserRoleAction(input: { userId: string; role: "BUYER" | "SELLER" | "ADMIN" }): Promise<AdminResult> {
  return staffAction("change-role", (staff) => changeRole(staff, input), { refreshPublic: true });
}

export async function suspendUserAction(input: { userId: string; reason: string }): Promise<AdminResult> {
  return staffAction("suspend-member", (staff) => suspendMember(staff, input), { refreshPublic: true });
}

export async function reactivateUserAction(input: { userId: string; note?: string }): Promise<AdminResult> {
  return staffAction("reactivate-member", (staff) => reactivateMember(staff, input), { refreshPublic: true });
}

export async function sendPasswordResetAction(userId: string): Promise<AdminResult> {
  return staffAction("send-reset-link", (staff) => sendResetLink(staff, userId), { refreshPublic: false });
}
