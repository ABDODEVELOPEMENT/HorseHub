import "server-only";
import type { z } from "zod";
import { DEMO_MESSAGE, demoMode } from "@/lib/demo";
import type { Contract } from "../api/contract";
import { currentActor, requireActor } from "../actor";
import type { Actor } from "../authz";
import { withRequestContext } from "../context";
import { AppError, HTTP_STATUS, forbidden, invalid, notFound, unavailable } from "../errors";
import { metrics } from "../metrics";
import { reportError } from "../report-error";
import { hit } from "../services/rate-limit";
import { parse } from "../validate";
import { clientIp, contextFrom } from "./client-info";

const MAX_BODY_BYTES = 64 * 1024;

type Parsed<S> = S extends z.ZodType ? z.output<S> : undefined;
type ActorFor<C extends Contract> = C["access"] extends "public" ? null : C["access"] extends "optional" ? Actor | null : Actor;

export type Meta = { page: { number: number; size: number; count: number; total: number } } | { nextCursor: string | null };

type Input<C extends Contract> = { request: Request; actor: ActorFor<C>; params: Parsed<C["params"]>; query: Parsed<C["query"]>; body: Parsed<C["body"]> };
type Output = Response | { data: unknown; meta?: Meta; status?: number; cache?: string };

/**
 * A request that changes something must come from our own pages. Browsers send
 * Origin (or at least Sec-Fetch-Site) with it and scripts can't alter either, so
 * another site can't use a member's session cookie. Clients that aren't browsers
 * send neither header and carry no one's cookie by accident.
 */
export function isCrossSite(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (origin) {
    const host = headers.get("x-forwarded-host") ?? headers.get("host");
    try {
      return new URL(origin).host !== host;
    } catch {
      return true; // "null" and malformed origins
    }
  }
  const site = headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && site !== "none";
}

/** Reads JSON up to the size limit, also when the length header is missing or wrong. */
async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw invalid("Send the request body as application/json.");
  const tooLarge = () => invalid("The request body is too large.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw tooLarge();
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read().catch(() => {
      throw invalid("The request was interrupted."); // the visitor left; nothing is wrong here
    });
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw invalid("The request body is not valid JSON.");
  }
}

const problem = (err: AppError, requestId: string) =>
  Response.json(
    { error: { code: err.code, message: err.message, requestId, ...(err.fieldErrors ? { details: err.fieldErrors } : {}) } },
    { status: HTTP_STATUS[err.code], headers: { "Cache-Control": "no-store", ...(err.retryAfterSec ? { "Retry-After": String(err.retryAfterSec) } : {}) } },
  );

/** Shared by the API and the few routes outside it: request id, timing, error format and reporting. */
export function handle(name: string, request: Request, fn: () => Promise<Response>): Promise<Response> {
  const context = contextFrom(request.headers);
  return withRequestContext(context, async () => {
    const stop = metrics.httpDuration.startTimer({ route: name, method: request.method });
    let response: Response;
    try {
      response = await fn();
    } catch (err) {
      const known = err instanceof AppError ? err : null;
      if (!known) await reportError(`api:${name}`, err);
      response = problem(known ?? new AppError("INTERNAL", "Something went wrong on our side."), context.requestId);
    }
    response.headers.set("X-Request-Id", context.requestId);
    stop({ status: response.status });
    return response;
  });
}

async function limitRequests(contract: Contract, actor: Actor | null, request: Request) {
  if (!actor && contract.freeWhenSignedOut) return;
  const state = actor ? await hit("api:user", actor.id) : await hit("api:ip", clientIp(request.headers) ?? "unknown");
  if (!state.allowed) throw new AppError("RATE_LIMITED", "Too many requests. Please slow down.", { retryAfterSec: state.retryAfterSec });
}

/** Builds a route handler from its contract: origin check, sign-in and permission, rate limit, validation, then `fn`. */
export function route<const C extends Contract>(contract: C, fn: (input: Input<C>) => Promise<Output>) {
  return (request: Request, context: { params: Promise<Record<string, unknown>> }): Promise<Response> =>
    handle(`/api/v1${contract.path}`, request, async () => {
      if (contract.method !== "GET" && isCrossSite(request.headers)) throw forbidden("Requests from other sites are not allowed.");
      if (demoMode && contract.method !== "GET") throw unavailable(DEMO_MESSAGE);
      const actor = contract.access === "public" ? null : contract.access === "optional" ? await currentActor() : await requireActor(contract.access, "Please sign in.");
      await limitRequests(contract, actor, request);

      let params: unknown;
      if (contract.params) {
        const result = contract.params.safeParse(await context.params);
        if (!result.success) throw notFound();
        params = result.data;
      }
      const query = contract.query && parse(contract.query, Object.fromEntries(new URL(request.url).searchParams), { message: "Invalid query parameters." });
      const body = contract.body && parse(contract.body, await readJson(request));

      const output = await fn({ request, actor, params, query, body } as Input<C>);
      if (output instanceof Response) return output;
      const { data, meta, status = 200, cache = "private, no-store" } = output;
      return Response.json(meta ? { data, meta } : { data }, { status, headers: { "Cache-Control": cache } });
    });
}
