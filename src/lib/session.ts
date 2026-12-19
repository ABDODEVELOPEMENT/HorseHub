import "server-only";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { currentAccount } from "@/server/actor";
import { can } from "@/server/authz";

/** Signed-in account for dashboard pages; redirects to sign-in otherwise. Call inside <Suspense>. */
export async function requireAccount(callbackPath: string) {
  await connection();
  const user = await currentAccount();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
  return { ...user, isSeller: can(user, "listing:manage") };
}

/** Staff-only pages. Anyone else gets the ordinary 404 page and none of the admin UI or data. Call inside <Suspense>. */
export async function requireAdmin(callbackPath: string) {
  const user = await requireAccount(callbackPath);
  if (user.role !== "ADMIN") notFound();
  return user;
}
