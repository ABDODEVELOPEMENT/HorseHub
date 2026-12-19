import { AsyncLocalStorage } from "node:async_hooks";

/** Facts about the current request that logs and the audit trail need, without passing them through every call. */
export type RequestContext = {
  requestId: string;
  /** Keyed hash of the client address; the address itself is never stored. */
  ipHash: string | null;
  userAgent: string | null;
};

const storage = new AsyncLocalStorage<RequestContext>();

export const withRequestContext = <T>(context: RequestContext, fn: () => T): T => storage.run(context, fn);
export const requestContext = (): RequestContext | undefined => storage.getStore();
