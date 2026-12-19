import { createHmac, randomUUID } from "node:crypto";
import type { RequestContext } from "../context";

type HeaderReader = { get(name: string): string | null };

/**
 * The client's address from X-Forwarded-For. Each proxy appends the address it
 * saw, so only the entries added by our own proxies can be trusted: with one
 * proxy that is the last entry. Anything further left was sent by the client.
 */
export function clientIp(headers: HeaderReader): string | null {
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
  const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return chain[Math.max(0, chain.length - hops)] ?? null;
}

export const hashIp = (ip: string | null) => (ip ? createHmac("sha256", process.env.AUTH_SECRET ?? "").update(ip).digest("base64url").slice(0, 22) : null);

export function contextFrom(headers: HeaderReader): RequestContext {
  const given = headers.get("x-request-id");
  return {
    requestId: given && /^[\w-]{8,64}$/.test(given) ? given : randomUUID(),
    ipHash: hashIp(clientIp(headers)),
    userAgent: headers.get("user-agent")?.slice(0, 200) ?? null,
  };
}
