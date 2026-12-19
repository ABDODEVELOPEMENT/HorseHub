/**
 * Failures a caller can act on. Services throw them; the server-action and API
 * wrappers turn them into a form result or an HTTP response. Anything else that
 * is thrown counts as a bug: it is logged, reported and shown as a generic error.
 */
export type ErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "RATE_LIMITED" | "UNAVAILABLE" | "INTERNAL";

export const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
  INTERNAL: 500,
};

export type FieldErrors = Record<string, string>;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly fieldErrors?: FieldErrors;
  readonly retryAfterSec?: number;

  constructor(code: ErrorCode, message: string, opts: { fieldErrors?: FieldErrors; retryAfterSec?: number } = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = opts.fieldErrors;
    this.retryAfterSec = opts.retryAfterSec;
  }
}

export const unauthenticated = (message = "Your session has expired. Please sign in again.") => new AppError("UNAUTHENTICATED", message);
export const forbidden = (message = "You don't have access to this.") => new AppError("FORBIDDEN", message);
export const notFound = (message = "Not found.") => new AppError("NOT_FOUND", message);
export const invalid = (message: string, fieldErrors?: FieldErrors) => new AppError("VALIDATION", message, { fieldErrors });
export const conflict = (message: string) => new AppError("CONFLICT", message);
export const unavailable = (message: string) => new AppError("UNAVAILABLE", message);
export const rateLimited = (message: string, retryAfterSec?: number) => new AppError("RATE_LIMITED", message, { retryAfterSec });
