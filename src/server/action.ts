import "server-only";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { DEMO_MESSAGE, demoMode } from "@/lib/demo";
import { withRequestContext, requestContext } from "./context";
import { AppError, type ErrorCode, type FieldErrors } from "./errors";
import { clientIp, contextFrom } from "./http/client-info";
import { metrics } from "./metrics";
import { reportError } from "./report-error";

export type ActionFailure = { ok: false; error: string; code?: ErrorCode; fieldErrors?: FieldErrors };
export type ActionResult<T extends object = { message?: string }> = ({ ok: true } & T) | ActionFailure;

/**
 * Wraps every server action. Gives it a request context for logs and the audit
 * trail, times it, and turns thrown errors into a result the form can show.
 * Unexpected errors are reported and reach the user only as a reference number.
 */
export async function runAction<T extends object>(name: string, fn: () => Promise<T>): Promise<({ ok: true } & T) | ActionFailure> {
  if (demoMode) return { ok: false, code: "UNAVAILABLE", error: DEMO_MESSAGE };
  const context = contextFrom(await headers());
  return withRequestContext(context, async () => {
    const stop = metrics.actionDuration.startTimer({ action: name });
    try {
      const value = await fn();
      stop({ outcome: "ok" });
      return { ok: true as const, ...value };
    } catch (err) {
      if (!(err instanceof AppError)) {
        // redirect() and notFound() work by throwing; they must reach Next.js.
        try {
          unstable_rethrow(err);
        } catch (internal) {
          stop({ outcome: "ok" });
          throw internal;
        }
        stop({ outcome: "error" });
        await reportError(`action:${name}`, err);
        return { ok: false, code: "INTERNAL", error: `Something went wrong on our side. Please try again. (Reference ${requestContext()?.requestId.slice(0, 8)})` };
      }
      stop({ outcome: err.code.toLowerCase() });
      return { ok: false, code: err.code, error: err.message, ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}) };
    }
  });
}

/** The visitor's address, for limits that apply before anyone is signed in. */
export const requestIp = async () => clientIp(await headers());
