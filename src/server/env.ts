import { z } from "zod";

/**
 * Environment variables, checked once when the server starts (src/instrumentation.ts).
 * A wrong value stops a production server immediately with a readable list, instead
 * of failing later inside some request. Optional integrations are all-or-nothing:
 * half a set of Cloudinary keys is a mistake, none at all is a choice.
 */
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <S extends z.ZodType>(schema: S) => z.preprocess(blankToUndefined, schema.optional());
const text = () => opt(z.string());

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string({ error: "is required" }).regex(/^postgres(ql)?:\/\//, "must be a postgresql:// connection string"),
  DIRECT_DATABASE_URL: opt(z.string().regex(/^postgres(ql)?:\/\//, "must be a postgresql:// connection string")),
  AUTH_SECRET: text(),
  NEXT_PUBLIC_SITE_URL: opt(z.url("must be a full URL such as https://example.com")),

  CLOUDINARY_CLOUD_NAME: text(), CLOUDINARY_API_KEY: text(), CLOUDINARY_API_SECRET: text(),
  STRIPE_SECRET_KEY: text(), STRIPE_WEBHOOK_SECRET: text(),
  RESEND_API_KEY: text(), EMAIL_FROM: text(), CONTACT_INBOX: text(),

  REALTIME_DRIVER: opt(z.enum(["memory", "postgres"])),
  JOBS_WORKER: opt(z.enum(["on", "off"])),
  TRUSTED_PROXY_HOPS: opt(z.coerce.number().int().min(1).max(5)),
  LOG_LEVEL: opt(z.enum(["debug", "info", "warn", "error", "silent"])),
  SLOW_QUERY_MS: opt(z.coerce.number().int().min(1)),
  METRICS_TOKEN: opt(z.string().min(16, "must have at least 16 characters")),
  SENTRY_DSN: opt(z.url("must be a Sentry DSN URL")),
  NEXT_PUBLIC_SENTRY_DSN: opt(z.url("must be a Sentry DSN URL")),
});

export type EnvReport = { errors: string[]; warnings: string[] };

export function checkEnv(source: Record<string, string | undefined>): EnvReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    for (const i of parsed.error.issues) errors.push(`${i.path.join(".")} ${i.message}`);
    return { errors, warnings };
  }
  const env = parsed.data;
  const production = env.NODE_ENV === "production";

  if (!env.AUTH_SECRET) errors.push("AUTH_SECRET is required (create one with `npx auth secret`)");
  else if (env.AUTH_SECRET.length < 32) errors.push("AUTH_SECRET must have at least 32 characters");

  const group = (name: string, keys: (keyof typeof env)[]) => {
    const missing = keys.filter((k) => !env[k]);
    if (missing.length > 0 && missing.length < keys.length) errors.push(`${name} is only partly configured; missing ${missing.join(", ")}`);
    return missing.length === 0;
  };
  const media = group("Cloudinary", ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]);
  const stripe = group("Stripe", ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]);
  if (env.RESEND_API_KEY && !env.EMAIL_FROM) errors.push("Email is only partly configured; missing EMAIL_FROM");

  if (production) {
    if (!env.NEXT_PUBLIC_SITE_URL) errors.push("NEXT_PUBLIC_SITE_URL is required in production");
    else if (!env.NEXT_PUBLIC_SITE_URL.startsWith("https://")) warnings.push("NEXT_PUBLIC_SITE_URL does not use https");
    if (!media) warnings.push("Cloudinary is not configured: photo and video uploads are switched off");
    if (!stripe) warnings.push("Stripe is not configured: checkout is switched off");
    if (!env.RESEND_API_KEY) warnings.push("Email is not configured: password resets and email notifications are switched off");
  }
  return { errors, warnings };
}
