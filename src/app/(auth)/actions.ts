"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { safePath } from "@/lib/safe-path";
import { loginSchema, type ChangePasswordInput, type ForgotPasswordInput, type LoginInput, type RegisterInput, type ResetPasswordInput } from "@/lib/validation/auth";
import { requestIp, runAction, type ActionResult as Result } from "@/server/action";
import { requireActor } from "@/server/actor";
import { AppError, invalid, rateLimited } from "@/server/errors";
import { changePassword, registerAccount, requestPasswordReset, resetPassword, revokeSessions } from "@/server/services/accounts";
import { CHECK_FIELDS, parse } from "@/server/validate";

export type ActionResult = Result;

const destination = (callbackUrl: unknown) => safePath(callbackUrl) ?? "/dashboard";

const REFUSED: Record<string, () => AppError> = {
  suspended: () => new AppError("FORBIDDEN", "This account has been suspended. Contact us through the contact page if you think this is a mistake."),
  rate_limited: () => rateLimited("Too many sign-in attempts. Please wait 15 minutes, or reset your password."),
};

export async function loginAction(input: LoginInput, callbackUrl?: string): Promise<ActionResult> {
  return runAction("login", async () => {
    const credentials = parse(loginSchema, input, CHECK_FIELDS);
    try {
      await signIn("credentials", { ...credentials, redirectTo: destination(callbackUrl) });
    } catch (err) {
      if (!(err instanceof AuthError)) throw err; // the redirect after a successful sign-in also arrives here
      if (err.type !== "CredentialsSignin") throw invalid("Sign-in failed. Please try again.");
      throw REFUSED[(err as { code?: string }).code ?? ""]?.() ?? invalid("Incorrect email or password.");
    }
    return {};
  });
}

export async function registerAction(input: RegisterInput, callbackUrl?: string): Promise<ActionResult> {
  return runAction("register", async () => {
    const credentials = await registerAccount(input, await requestIp());
    try {
      await signIn("credentials", { ...credentials, redirectTo: destination(callbackUrl) });
    } catch (err) {
      if (err instanceof AuthError) throw invalid("Account created, but automatic sign-in failed. Please sign in.");
      throw err;
    }
    return {};
  });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

export async function forgotPasswordAction(input: ForgotPasswordInput): Promise<ActionResult> {
  return runAction("forgot-password", async () => requestPasswordReset(input, await requestIp()));
}

export async function resetPasswordAction(input: ResetPasswordInput): Promise<ActionResult> {
  return runAction("reset-password", () => resetPassword(input));
}

/*
 * Both end every session, so this device is signed in again with a fresh one. They finish with a
 * redirect: Next.js would otherwise redraw the page within this request, where the old and now
 * invalid cookie is still the one Auth.js reads, and the member would land on the sign-in page.
 */
export async function changePasswordAction(input: ChangePasswordInput): Promise<ActionResult> {
  return runAction("change-password", async () => {
    const credentials = await changePassword(await requireActor("account:manage"), input);
    await signIn("credentials", { ...credentials, redirectTo: "/dashboard/security?done=password" });
    return {};
  });
}

export async function revokeSessionsAction(currentPassword: string): Promise<ActionResult> {
  return runAction("revoke-sessions", async () => {
    const credentials = await revokeSessions(await requireActor("account:manage"), currentPassword);
    await signIn("credentials", { ...credentials, redirectTo: "/dashboard/security?done=sessions" });
    return {};
  });
}
