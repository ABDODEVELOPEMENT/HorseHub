import { requestContext } from "./context";

/**
 * Structured logging: one JSON object per line in production, readable lines in
 * development. Fields whose names suggest a secret or personal data are masked,
 * so passing a whole object by mistake doesn't leak them.
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 } as const;
export type LogLevel = keyof typeof LEVELS;
type Fields = Record<string, unknown>;

const SENSITIVE = /pass(word|wd)?|secret|token|authorization|cookie|api[-_]?key|credential|signature|^(email|to|phone|ip|body|text)$/i;
const MAX_DEPTH = 4;

function threshold(): number {
  const configured = process.env.LOG_LEVEL as LogLevel | undefined;
  if (configured && configured in LEVELS) return LEVELS[configured];
  return process.env.NODE_ENV === "production" ? LEVELS.info : LEVELS.debug;
}

export function redact(value: unknown, depth = 0): unknown {
  if (value instanceof Error) {
    const { name, message, stack } = value;
    const extra = { ...(value as unknown as Fields) };
    return { name, message, stack, ...(redact(extra, depth + 1) as Fields) };
  }
  if (value instanceof Date || value === null || typeof value !== "object") return typeof value === "bigint" ? value.toString() : value;
  if (depth >= MAX_DEPTH) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) && v != null ? "[redacted]" : redact(v, depth + 1)]));
}

function write(level: Exclude<LogLevel, "silent">, message: string, fields: Fields) {
  if (LEVELS[level] < threshold()) return;
  const context = requestContext();
  const data = redact(fields) as Fields;
  const out = level === "error" ? console.error : level === "warn" ? console.warn : console.info;
  if (process.env.NODE_ENV === "production") {
    out(JSON.stringify({ time: new Date().toISOString(), level, message, ...(context ? { requestId: context.requestId } : {}), ...data }));
  } else {
    const rest = Object.keys(data).length ? data : undefined;
    if (rest) out(`[${level}] ${message}`, rest);
    else out(`[${level}] ${message}`);
  }
}

export const logger = {
  debug: (message: string, fields: Fields = {}) => write("debug", message, fields),
  info: (message: string, fields: Fields = {}) => write("info", message, fields),
  warn: (message: string, fields: Fields = {}) => write("warn", message, fields),
  error: (message: string, fields: Fields = {}) => write("error", message, fields),
};
