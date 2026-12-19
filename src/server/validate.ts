import { z } from "zod";
import { invalid, type FieldErrors } from "./errors";

/** Ids are checked at runtime: server actions and the API are public, so "a string" can't be assumed. */
export const idSchema = z.string().regex(/^c[a-z0-9]{20,32}$/, "Invalid id.");

/** First message per field, in the shape the forms display. */
export function toFieldErrors(issues: readonly { path: PropertyKey[]; message: string }[]): FieldErrors {
  const out: FieldErrors = {};
  for (const i of issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}

type ParseOptions = {
  /** Message shown above the form. Defaults to the first problem found. */
  message?: string;
};

/** Parses untrusted input or throws a VALIDATION error with one message per field. */
export function parse<S extends z.ZodType>(schema: S, input: unknown, opts: ParseOptions = {}): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const { issues } = result.error;
  throw invalid(opts.message ?? issues[0]?.message ?? "Please check the form.", toFieldErrors(issues));
}

export const CHECK_FIELDS = { message: "Please check the highlighted fields." } as const;

/** An id that doesn't look like one can't belong to anything, so it reads as "not found". */
export function parseId(input: unknown, notFoundError: Error): string {
  const result = idSchema.safeParse(input);
  if (!result.success) throw notFoundError;
  return result.data;
}
