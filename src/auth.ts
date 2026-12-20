import { createHash, randomBytes } from "node:crypto";
import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import { demoMode } from "@/lib/demo";
import { requestContext, withRequestContext } from "@/server/context";
import { clientIp, contextFrom } from "@/server/http/client-info";
import { logger } from "@/server/logger";
import { sessionState, verifyCredentials } from "@/server/services/accounts";

/** Shown only after a correct password, so it doesn't reveal which emails have accounts. */
export class SuspendedAccountError extends CredentialsSignin {
  code = "suspended";
}
/** Too many wrong passwords. Applies to unknown emails too, so it doesn't reveal which ones have accounts. */
export class TooManyAttemptsError extends CredentialsSignin {
  code = "rate_limited";
}

type AppRole = "BUYER" | "SELLER" | "ADMIN";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: AppRole } & DefaultSession["user"];
  }
  interface User {
    role?: AppRole;
    passwordKey?: string;
    sessionVersion?: number;
  }
}

/** Changes whenever the password does. Kept inside the encrypted session token, never shown to anyone. */
const passwordKey = (passwordHash: string | null) => createHash("sha256").update(passwordHash ?? "").digest("base64url").slice(0, 22);

/**
 * Auth.js v5. Credentials sign-in requires JWT sessions; the Prisma adapter
 * is wired so OAuth providers (Google, Apple) can be added without schema changes.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  trustHost: true,
  // Auth.js insists on a secret even though nobody can sign in to a demo. Otherwise it reads AUTH_SECRET.
  ...(demoMode ? { secret: randomBytes(32).toString("base64url") } : {}),
  logger: {
    // A wrong password is expected and already counted; everything else is worth a log line.
    error: (error) => {
      if (!(error instanceof CredentialsSignin)) logger.error("auth", { error });
    },
    warn: (code) => logger.debug("auth", { code }),
    debug: () => {},
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        // Also reached directly at /api/auth/callback/credentials, so the context may not exist yet.
        const result = await withRequestContext(requestContext() ?? contextFrom(request.headers), () => verifyCredentials(raw, clientIp(request.headers)));
        if (result.ok) {
          const { passwordHash, sessionVersion, id, email, name, image, role } = result.user;
          return { id, email, name, image, role, sessionVersion, passwordKey: passwordKey(passwordHash) };
        }
        if (result.reason === "suspended") throw new SuspendedAccountError();
        if (result.reason === "blocked") throw new TooManyAttemptsError();
        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role ?? "BUYER";
        token.passwordKey = user.passwordKey;
        token.sessionVersion = user.sessionVersion ?? 0;
        return token;
      }
      // A suspension, a new password or "sign out everywhere" ends every session opened before it.
      const account = token.sub ? await sessionState(token.sub) : null;
      if (!account || token.passwordKey !== passwordKey(account.passwordHash) || (token.sessionVersion ?? 0) !== account.sessionVersion) return null;
      return token;
    },
    async session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = (token.role as AppRole) ?? "BUYER";
      return session;
    },
  },
});
